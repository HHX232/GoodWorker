import defaults from '@/shared/legal/defaults.json'
export const metadata = { title: 'Политика возврата', alternates: { canonical: '/refund' } }
import { getLocale } from 'next-intl/server'
import { published } from '@/shared/legal/documents'
import { PublishedDocument } from '@/shared/legal/PublishedDocument'

export default async function Page() {
  const doc = await published('refund', await getLocale())
  return doc ? <PublishedDocument doc={doc} /> : <PublishedDocument doc={{ slug: 'refund', ...defaults['refund'] }} />
}
