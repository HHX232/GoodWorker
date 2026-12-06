import { prisma } from '@/shared/prisma/prisma'

export const builtins = ['privacy', 'terms', 'refund', 'cookies', 'account-deletion']
export const documentPath = (slug: string) => builtins.includes(slug) ? '/' + slug : '/legal/' + slug
export const validSlug = (slug: string) => /^[a-z][a-z0-9-]{0,79}$/.test(slug)

export function published(slug: string, locale: string) {
  return prisma.legalDocument.findUnique({ where: { slug_locale: { slug, locale } } })
}
