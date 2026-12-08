import { winterCreditAvailable, winterCreditId } from '@/shared/lib/winterCampaign'
import { prisma } from '@/shared/prisma/prisma'
import type { WalletUser } from './wallet'

/** A unique ledger id claims the grant. The claim and the balance update commit together. */
export async function creditWallet(user: WalletUser, amountCents: number, id: string, description: string, vipOnly = false, zeroGift = false) {
  return prisma.$transaction(async tx => {
    const teacher = user.role === 'TEACHER'
    const type = vipOnly ? 'PROMO_BONUS' : 'DEPOSIT'
    const claim = await tx.walletTransaction.createMany({
      data: { id, ...(teacher ? { teacherId: user.id } : { studentId: user.id }), userRole: user.role,
        type, amountCents, balanceAfterCents: 0, description },
      skipDuplicates: true,
    })
    if (!claim.count) return false
    const where = { id: user.id, ...(zeroGift ? { balanceCents: 0 } : {}), ...(vipOnly ? { isVip: true, OR: [{ vipExpiresAt: null }, { vipExpiresAt: { gt: new Date() } }] } : {}) }
    const data = { balanceCents: { increment: amountCents } }
    const updated = teacher ? await tx.teacher.updateMany({ where, data }) : await tx.student.updateMany({ where, data })
    if (!updated.count) {
      await tx.walletTransaction.delete({ where: { id } })
      return false
    }
    const query = { where: { id: user.id }, select: { balanceCents: true } }
    const row = teacher ? await tx.teacher.findUniqueOrThrow(query) : await tx.student.findUniqueOrThrow(query)
    await tx.walletTransaction.update({ where: { id }, data: { balanceAfterCents: row.balanceCents } })
    if (zeroGift) await tx.notification.create({ data: { ...(teacher ? { teacherId: user.id } : { studentId: user.id }), type: "WALLET_GIFT", title: "Бонус VIP: +$1", body: "Баланс закончился. Мы начислили вам разовый бонус $1.", payload: { url: "/wallet" } } })
    return true
  })
}

export async function grantVipCredits(user: WalletUser, now = new Date()) {
  const account = user.role + ':' + user.id
  if (winterCreditAvailable(now)) {
    await creditWallet(user, 400, winterCreditId(user.role, user.id), 'Бонус на месяц · декабрь 2026')
  }
  const month = now.toISOString().slice(0, 7)
  const monthlyId = 'vip-month:' + account + ':' + month
  const query = { where: { id: user.id }, select: { isVip: true, vipExpiresAt: true } }
  const vip = user.role === 'TEACHER' ? await prisma.teacher.findUnique(query) : await prisma.student.findUnique(query)
  if (!vip?.isVip || (vip.vipExpiresAt && vip.vipExpiresAt <= now)) return
  const exists = await prisma.walletTransaction.findUnique({ where: { id: monthlyId }, select: { id: true } })
  if (!exists) await creditWallet(user, 500, monthlyId, 'Ежемесячное начисление VIP · ' + month, true)
}

export function grantZeroGift(user: WalletUser) {
  return creditWallet(user, 100, 'vip-zero:' + user.role + ':' + user.id, 'Разовый бонус VIP при нулевом балансе', true, true)
}
