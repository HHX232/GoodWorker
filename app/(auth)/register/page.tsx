import { returnPath } from '@/shared/lib/authReturn'
import RegisterPage from '@/_pages/RegisterPage/RegisterPage'

import { getTranslations } from 'next-intl/server'
import type { Metadata } from 'next'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('PageTitles')
  return { title: t('register') }
}

export default async function page({ searchParams }: { searchParams: Promise<{ role?: string; callbackUrl?: string | string[] }> }) {
  const {role, callbackUrl} = await searchParams
  return <RegisterPage teacher={role === 'teacher'} target={returnPath(callbackUrl)} />
}
