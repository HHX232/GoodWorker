import { auth } from '../../../auth'
import { redirect } from 'next/navigation'
import { authLink } from '@/shared/lib/authReturn'
import { FeedbackPage } from '@/_pages/FeedbackPage/FeedbackPage'

import { getTranslations } from 'next-intl/server'
import type { Metadata } from 'next'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('PageTitles')
  return { title: t('feedback') }
}


export default async function Page({ searchParams }: { searchParams: Promise<{ request?: string }> }) {
  const { request } = await searchParams
  const subject = request === 'balance' ? 'Вопрос о балансе' : request === 'deletion' ? 'Удаление аккаунта' : request === 'refund' ? 'Возврат оплаты' : ''
  if (subject && !(await auth())?.user?.id) {
    redirect(authLink('/login', '/feedback?request=' + request))
  }
  return <FeedbackPage key={subject} initialSubject={subject} />
}
