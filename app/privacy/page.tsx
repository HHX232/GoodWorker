import Original from './Original'
import { getLocale } from 'next-intl/server'
import { published } from '@/shared/legal/documents'
import { PublishedDocument } from '@/shared/legal/PublishedDocument'

export default async function Page() {
  const doc = await published('privacy', await getLocale())
  return doc ? <PublishedDocument doc={doc} /> : <Original />
}
