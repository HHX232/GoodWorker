import { trackTutorTrial } from '@/shared/lib/tutorMetrics'
import { recordSiteActivity } from './siteActivity'
import { registrationCredit } from '@/shared/lib/registrationCredit'
import { randomUUID } from 'node:crypto'
import { applyReferralCode } from '@/lib/applyReferralCode'
import { hasCyrillic, transliterateCyrillicToLatin } from '@/shared/lib/transliterate'
import { prisma } from '@/shared/prisma/prisma'

type Role = 'STUDENT' | 'TEACHER'
type SocialProfile = {
  provider: 'yandex' | 'telegram'
  subject: string
  role: Role | null
  name?: string | null
  email?: string | null
  avatarUrl?: string | null
  phone?: string | null
  campaign?: string
  referralCode?: string | null
  telegramChatId?: bigint | null
}

const select = { id: true, name: true, email: true, avatarUrl: true, isBanned: true } as const

export async function resolveSocialUser(profile: SocialProfile) {
  const { provider, subject, role } = profile
  if (!subject.trim()) throw new Error('Missing social identity')
  const { user, created } = await prisma.$transaction(async tx => {
    // Concurrent first sign-ins can select different roles. Serialize by provider identity.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${provider + ':' + subject}, 0))`
    const identity = await tx.socialIdentity.findUnique({
      where: { provider_subject: { provider, subject } },
      select: { student: { select }, teacher: { select } },
    })
    const telegramChatId = provider === 'telegram' ? profile.telegramChatId : null
    if (identity) {
      const account = identity.student ?? identity.teacher
      if (!account || account.isBanned) throw new Error('Account unavailable')
      const avatarUrl = !account.avatarUrl && provider === 'yandex' ? profile.avatarUrl : undefined
      if (telegramChatId || avatarUrl) {
        const update = { where: { id: account.id }, data: { telegramChatId: telegramChatId ?? undefined, avatarUrl } }
        if (identity.student) await tx.student.update(update)
        else await tx.teacher.update(update)
      }
      const existingRole: Role = identity.student ? 'STUDENT' : 'TEACHER'
      return { user: { id: account.id, name: account.name, email: account.email, role: existingRole }, created: false }
    }

    if (role !== 'STUDENT' && role !== 'TEACHER') throw new Error('Role selection required')
    // Both account tables require email. A reserved, unroutable address represents missing email.
    const email = profile.email?.trim().toLowerCase() || randomUUID() + '@social.invalid'
    const where = { email: { equals: email, mode: 'insensitive' as const } }
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${email}, 1))`
    const taken = await tx.student.findFirst({ where, select: { id: true } })
      || await tx.teacher.findFirst({ where, select: { id: true } })
      || await tx.adminEmail.findFirst({ where, select: { id: true } })
    if (taken) throw new Error('Email already registered')
    const name = profile.name?.trim() || (role === 'STUDENT' ? 'Ученик' : 'Репетитор')
    const data = {
      email, name, nameTransliterated: hasCyrillic(name) ? transliterateCyrillicToLatin(name) : null,
      avatarUrl: profile.avatarUrl, phone: profile.phone, telegramChatId,
      socialIdentities: { create: { provider, subject } },
    }
    const account = role === 'STUDENT'
      ? await tx.student.create({ data: { ...data, ...registrationCredit('STUDENT') }, select })
      : await tx.teacher.create({ data: { ...data, ...registrationCredit('TEACHER') }, select })
    return { user: { id: account.id, name: account.name, email: account.email, role }, created: true }
  })
  const referralCode = profile.referralCode?.trim()
  if (created && referralCode) await applyReferralCode(user.id, user.role, referralCode).catch(() => null)
  if (created) {
    const audience = user.role === 'TEACHER' ? 'teacher' : 'student'
    if (audience === 'teacher') await trackTutorTrial(provider)
    await recordSiteActivity('signup_' + audience, user.id, audience, profile.campaign ?? '')
  }
  return user
}
