import { auth } from '../../auth'
import { redirect } from 'next/navigation'
import { TodayPage } from '@/_pages/TodayPage/TodayPage'
import { resolveVip } from '@/lib/vipStatus'
import { getTranslations } from 'next-intl/server'
import type { Metadata } from 'next'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('today')
  return { title: t('metaTitle') }
}

export default async function TodayRoute() {
  const session = await auth()
  if (!session) redirect('/login')

  const { role, email } = session.user as { role: string; email?: string | null }
  // ADMIN = TEACHER: сид-репетитор входит ролью ADMIN; ему, как и в календаре, VIP-функции открыты
  if (role === 'TEACHER' || role === 'ADMIN') {
    const isVip = role === 'ADMIN' || (!!email && await resolveVip(email))
    return <TodayPage role='teacher' isVip={isVip} teacherId={session.user.id} />
  }
  if (role === 'STUDENT') return <TodayPage role='student' />
  redirect('/profile')
}
