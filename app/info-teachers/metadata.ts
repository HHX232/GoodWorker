import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { SITE_URL } from '@/shared/lib/seo/siteUrl'
import { TUTOR_PATH } from '@/shared/lib/tutorExperiment'

export async function tutorMetadata(page: 'offer' | 'lesson' | 'board'): Promise<Metadata> {
  const t = await getTranslations('TutorSeo')
  const title = t(`${page}Title`) + ' | GoodWorker'
  const description = t(`${page}Description`)
  const url = SITE_URL + TUTOR_PATH + (page === 'board' ? '/board' : '')
  const images = [{ url: SITE_URL + '/logos/web-app-manifest-512x512.png', width: 512, height: 512, alt: 'GoodWorker' }]
  return {
    title: { absolute: title }, description, alternates: { canonical: url },
    openGraph: { title, description, url, type: 'website', siteName: 'GoodWorker', images },
    twitter: { card: 'summary', title, description, images },
  }
}
