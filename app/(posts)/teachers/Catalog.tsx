import {listTeachers} from '@/shared/lib/listTeachers'
import { PageActivity } from '../../PageActivity'
import TeachersPage from '@/_pages/PublickPages/TeachersPage/TeachersPage'

export default async function Catalog({subject}: {subject?: {slug: string; title: string}}) {
  const result = await listTeachers(new URLSearchParams(subject ? {subject: subject.slug} : {}))
  const teachers = result.teachers.map(t => ({...t, lastSeenAt: t.lastSeenAt?.toISOString() ?? null}))
  return <><PageActivity action="catalog" /><TeachersPage key={subject?.slug} subject={subject} initialData={{ teachers, pagination: result.pagination }} /></>
}
