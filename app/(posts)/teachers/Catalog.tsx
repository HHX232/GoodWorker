import { cookies } from 'next/headers'
import { HOME_COOKIE, HOME_PREVIEW_COOKIE, homeGroup, homePreview } from '@/shared/lib/homeExperiment'
import {listTeachers} from '@/shared/lib/listTeachers'
import { PageActivity } from '../../PageActivity'
import TeachersPage from '@/_pages/PublickPages/TeachersPage/TeachersPage'

export default async function Catalog({subject}: {subject?: {slug: string; title: string}}) {
  const jar = await cookies()
  const variant = homePreview(jar.get(HOME_PREVIEW_COOKIE)?.value) ?? homeGroup(jar.get(HOME_COOKIE)?.value) ?? 'c'
  const result = await listTeachers(new URLSearchParams(subject ? {subject: subject.slug} : {}))
  const teachers = result.teachers.map(t => ({...t, lastSeenAt: t.lastSeenAt?.toISOString() ?? null}))
  return <><PageActivity action="catalog" /><TeachersPage studyHeader={variant === 'c'} key={subject?.slug} subject={subject} initialData={{ teachers, pagination: result.pagination }} /></>
}
