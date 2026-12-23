import {activeSubjects} from '@/shared/lib/seo/teacherSubjects'
import type { MetadataRoute } from 'next'
import { prisma } from '@/shared/prisma/prisma'
import { slugify } from '@/shared/lib/slugify'

import { SITE_URL } from '@/shared/lib/seo/siteUrl'
// Built per request: the DB is not reachable during the Railway build, a prerendered sitemap would have no posts.
export const dynamic = 'force-dynamic'

const STATIC: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'] }[] = [
  { path: '/', priority: 1, changeFrequency: 'daily' },
  { path: '/info-chess', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/lecture', priority: 0.9, changeFrequency: 'weekly' },
  { path: '/info-pdf-to-test', priority: 0.9, changeFrequency: 'weekly' },
  { path: '/info-storage', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/info-teachers', priority: 0.9, changeFrequency: 'weekly' },
  { path: '/info-teachers/board', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/teachers', priority: 0.8, changeFrequency: 'daily' },
  { path: '/posts', priority: 0.4, changeFrequency: 'daily' },
  { path: '/vip', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/pomodoro', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/game', priority: 0.3, changeFrequency: 'monthly' },
  { path: '/privacy', priority: 0.2, changeFrequency: 'yearly' },
  { path: '/register', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/workflows-list', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/refund', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/cookies', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/account-deletion', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/legal', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/terms', priority: 0.2, changeFrequency: 'yearly' },
]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = STATIC.map(p => ({ url: `${SITE_URL}${p.path === '/' ? '' : p.path}`, changeFrequency: p.changeFrequency, priority: p.priority }))
  try {
    const posts = await prisma.post.findMany({
      where: { visibility: 'PUBLIC', moderationStatus: 'PUBLISHED' },
      select: { id: true, slug: true, title: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 5000,
    })
    // Same URL as the post card: the slug when there is one, else /post/<title>/<id> (older posts).
    for (const p of posts) pages.push({ url: `${SITE_URL}/post/${p.slug ? encodeURIComponent(p.slug) : `${slugify(p.title)}/${p.id}`}`, lastModified: p.updatedAt, changeFrequency: 'weekly', priority: 0.6 })
  } catch (e) {
    // The DB being down must not take the static part of the sitemap with it.
    console.error('[sitemap] posts failed', e)
  }
  try {
    for (const {slug} of await activeSubjects()) {
      pages.push({url: SITE_URL + '/teachers/' + slug, priority: 0.9, changeFrequency: 'daily'})
    }
  } catch (error) {
    console.error('[sitemap] subjects failed', error)
  }
  return pages
}
