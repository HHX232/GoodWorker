import {listTeachers} from '@/shared/lib/listTeachers'
import { getTranslations } from 'next-intl/server'
import type { Metadata } from 'next'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('PageTitles')
  return { title: t('teachers') }
}

import { PageActivity } from '../../PageActivity'
import TeachersPage from '@/_pages/PublickPages/TeachersPage/TeachersPage'

export default async function TeachersServerPage() {
  const result = await listTeachers(new URLSearchParams())
  const teachers = result.teachers.map(t => ({...t, lastSeenAt: t.lastSeenAt?.toISOString() ?? null}))
  return <><PageActivity action="catalog" /><TeachersPage initialData={{ teachers, pagination: result.pagination }} /></>
}
