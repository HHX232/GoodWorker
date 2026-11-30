import { returnPath } from '@/shared/lib/authReturn'
import ForgotPasswordPage from '@/_pages/ForgotPasswordPage/ForgotPasswordPage'

import { getTranslations } from 'next-intl/server'
import type { Metadata } from 'next'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('PageTitles')
  return { title: t('forgotPassword') }
}

export default async function page({ searchParams }: { searchParams: Promise<{ callbackUrl?: string | string[] }> }) {
  return <ForgotPasswordPage target={returnPath((await searchParams).callbackUrl)} />
}
