import { notFound } from 'next/navigation'
import { getLocale } from 'next-intl/server'
import { builtins, published } from '@/shared/legal/documents'
import { PublishedDocument } from '@/shared/legal/PublishedDocument'

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (builtins.includes(slug)) notFound()
  const doc = await published(slug, await getLocale()) ?? await published(slug, 'ru')
  if (!doc) notFound()
  return <PublishedDocument doc={doc} />
}
