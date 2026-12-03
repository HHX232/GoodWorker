import { prisma } from '@/shared/prisma/prisma'
import type { LectureNote, LectureSettings } from '@prisma/client'
import type { AIUsage } from '@/lib/openrouter'
import { isStorageAdmin } from '@/shared/lib/tutorFiles/storage'
import { grantZeroGift } from '@/shared/lib/wallet/credits'
import { computeCostCents } from '@/shared/lib/wallet/pricing'
import { requireWalletBalance, type WalletUser } from '@/shared/lib/wallet/wallet'

// The ONE place /lecture touches the Wallet (same pattern as
// tutorFiles/billing.ts). Wallet build: the owner pays from their balance —
// `pricePerMinuteCents` per started minute of recording (charged as chunks
// arrive) and DeepSeek's own cost of every lecture AI call + `aiMarkupPercent`.
// Admins (AdminEmail) aren't charged. `maxMinutesPerDay` stays a safety cap.
export const LECTURE_BILLING_ENABLED = true

export const LECTURE_SETTINGS_DEFAULTS = {
  baseMinutes: 30,
  basePer5MinKopecks: 500,
  extraPer5MinKopecks: 200,
  aiMarkup: 3,
  aiInputPer1MKopecks: 2600,
  aiOutputPer1MKopecks: 10000,
  maxMinutesPerDay: 240,
  pricePerMinuteCents: 1,
  aiMarkupPercent: 200,
} as const

export type LectureTariff = Omit<LectureSettings, 'id' | 'updatedAt'>

export async function getLectureSettings(): Promise<LectureTariff> {
  const row = await prisma.lectureSettings.findUnique({ where: { id: 'global' } })
  if (!row) return { ...LECTURE_SETTINGS_DEFAULTS }
  const { id, updatedAt, ...rest } = row
  void id; void updatedAt
  return rest
}

/**
 * Tariff (decided with the owner): the first `baseMinutes` cost
 * `basePer5MinKopecks` per started 5 minutes; after that every started 5
 * minutes costs `extraPer5MinKopecks`, plus DeepSeek's own cost of the
 * tokens spent past the base part × `aiMarkup`. Tokens are split between the
 * two parts in proportion to time.
 */
export function lectureCostKopecks(t: LectureTariff, recordedMs: number, promptTokens: number, completionTokens: number): number {
  const minutes = recordedMs / 60_000
  if (minutes <= 0) return 0
  const baseMin = Math.min(minutes, t.baseMinutes)
  const extraMin = Math.max(0, minutes - t.baseMinutes)
  const blocks = (m: number) => Math.ceil(m / 5)
  const aiCost = (promptTokens * t.aiInputPer1MKopecks + completionTokens * t.aiOutputPer1MKopecks) / 1_000_000
  const extraShare = extraMin / minutes
  return Math.round(blocks(baseMin) * t.basePer5MinKopecks + blocks(extraMin) * t.extraPer5MinKopecks + aiCost * extraShare * t.aiMarkup)
}

/** Minutes this owner already recorded today (server day), across lectures. */
export async function minutesRecordedToday(ownerId: string, ownerRole: 'STUDENT' | 'TEACHER'): Promise<number> {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const rows = await prisma.lectureChunk.aggregate({
    where: { createdAt: { gte: start }, lecture: { ownerId, ownerRole } },
    _sum: { durationMs: true },
  })
  return (rows._sum.durationMs ?? 0) / 60_000
}

// ─── Wallet ─────────────────────────────────────────────────────────────

type Owner = Pick<LectureNote, 'ownerId' | 'ownerRole'>

/** Who pays for a lecture: its owner — null for admins, who use /lecture for free. */
async function payer(lecture: Owner): Promise<WalletUser | null> {
  const role = lecture.ownerRole === 'STUDENT' ? 'STUDENT' : 'TEACHER'
  if (role === 'TEACHER' && (await isStorageAdmin(lecture.ownerId))) return null
  return { id: lecture.ownerId, role }
}

/**
 * Before recording a chunk / calling the AI: the balance must cover at least
 * `needCents` (one minute of recording, or a cent for an AI call — its real
 * cost is only known afterwards; the debit is zero-floor). Throws
 * InsufficientBalanceError → the route answers 402 (insufficientBalanceResponse).
 */
export async function assertLectureBalance(lecture: Owner, needCents: number): Promise<void> {
  const user = await payer(lecture)
  if (!user || needCents <= 0) return
  await requireWalletBalance(user, needCents)
}

/** One minute's price, rounded up to a whole cent — what a chunk needs on the balance. */
export async function minuteNeedCents(): Promise<number> {
  const t = await getLectureSettings()
  return t.pricePerMinuteCents > 0 ? Math.ceil(t.pricePerMinuteCents) : 0
}

/** Lock the note and its wallet while updating the minute cursor, balance and ledger. */
async function chargeLecture(lectureId: string, usage?: AIUsage) {
  const tariff = await getLectureSettings()
  const owner = await prisma.lectureNote.findUniqueOrThrow({ where: { id: lectureId }, select: { ownerId: true, ownerRole: true } })
  const user = await payer(owner)
  if (!user) return
  const endedAtZero = await prisma.$transaction(async tx => {
    const [note] = await tx.$queryRaw<{ recordedMs: number; chargedMinutes: number; title: string }[]>`
      SELECT "recordedMs", "chargedMinutes", title FROM "LectureNote" WHERE id = ${lectureId} FOR UPDATE`
    if (!note) return false
    const minutes = Math.ceil(note.recordedMs / 60000)
    const delta = minutes - note.chargedMinutes
    if (!usage && delta <= 0) return false
    const cost = usage ? computeCostCents(usage, new Date(), tariff.aiMarkupPercent)
      : Math.round(minutes * tariff.pricePerMinuteCents) - Math.round(note.chargedMinutes * tariff.pricePerMinuteCents)
    if (!usage) await tx.lectureNote.update({ where: { id: lectureId }, data: { chargedMinutes: minutes } })
    if (cost <= 0) return false
    const teacher = user.role === 'TEACHER'
    const [account] = teacher
      ? await tx.$queryRaw<{ balanceCents: number }[]>`SELECT "balanceCents" FROM "Teacher" WHERE id = ${user.id} FOR UPDATE`
      : await tx.$queryRaw<{ balanceCents: number }[]>`SELECT "balanceCents" FROM "Student" WHERE id = ${user.id} FOR UPDATE`
    const charged = Math.min(cost, account.balanceCents)
    const balanceCents = account.balanceCents - charged
    const update = { where: { id: user.id }, data: { balanceCents } }
    if (teacher) await tx.teacher.update(update)
    else await tx.student.update(update)
    await tx.walletTransaction.create({ data: {
      ...(teacher ? { teacherId: user.id } : { studentId: user.id }), userRole: user.role, type: 'LECTURE_DEBIT',
      amountCents: charged, balanceAfterCents: balanceCents, shortfallCents: cost - charged || null,
      description: `Конспект «${note.title || 'Лекция'}»: ${usage ? 'ИИ' : delta + ' мин записи'}`,
      endpoint: usage ? 'lecture/ai' : 'lecture/minutes',
      rawCostCents: usage ? computeCostCents(usage, new Date(), 0) : null,
      totalTokens: usage ? usage.promptTokens + usage.completionTokens : null,
    } })
    await tx.lectureNote.update({ where: { id: lectureId }, data: { chargedCents: { increment: charged } } })
    return balanceCents === 0
  })
  if (endedAtZero) await grantZeroGift(user)
}

export function chargeLectureMinutes(lectureId: string) { return chargeLecture(lectureId) }
export function chargeLectureAI(lectureId: string, usage: AIUsage) { return chargeLecture(lectureId, usage) }
