import { returnPath } from '@/shared/lib/authReturn'
import RegisterPage from '@/_pages/RegisterPage/RegisterPage'

import { getTranslations } from 'next-intl/server'
import type { Metadata } from 'next'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('PageTitles')
  return { title: t('register') }
}

export default async function page({ searchParams }: { searchParams: Promise<{ callbackUrl?: string | string[] }> }) {
  return <RegisterPage target={returnPath((await searchParams).callbackUrl)} />
}
