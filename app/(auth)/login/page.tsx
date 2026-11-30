import { returnPath } from '@/shared/lib/authReturn'
import LoginPage from '@/_pages/LoginPage/LoginPage'

import { getTranslations } from 'next-intl/server'
import type { Metadata } from 'next'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('PageTitles')
  return { title: t('login') }
}

export default async function page({ searchParams }: { searchParams: Promise<{ callbackUrl?: string | string[] }> }) {
  return <LoginPage target={returnPath((await searchParams).callbackUrl)} />
}
