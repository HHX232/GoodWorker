import defaults from '@/shared/legal/defaults.json'
export const metadata = { title: 'Удаление аккаунта по запросу', alternates: { canonical: '/account-deletion' } }
import { getLocale } from 'next-intl/server'
import { published } from '@/shared/legal/documents'
import { PublishedDocument } from '@/shared/legal/PublishedDocument'

export default async function Page() {
  const doc = await published('account-deletion', await getLocale())
  return doc ? <PublishedDocument doc={doc} /> : <PublishedDocument doc={{ slug: 'account-deletion', ...defaults['account-deletion'] }} />
}
