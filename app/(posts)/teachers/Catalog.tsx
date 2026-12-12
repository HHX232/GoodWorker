import {listTeachers} from '@/shared/lib/listTeachers'
import {activeSubjects} from '@/shared/lib/seo/teacherSubjects'
import { PageActivity } from '../../PageActivity'
import TeachersPage from '@/_pages/PublickPages/TeachersPage/TeachersPage'

export default async function Catalog({subject}: {subject?: {slug: string; title: string}}) {
  const [result, links] = await Promise.all([
    listTeachers(new URLSearchParams(subject ? {subject: subject.slug} : {})),
    activeSubjects(),
  ])
  const teachers = result.teachers.map(t => ({...t, lastSeenAt: t.lastSeenAt?.toISOString() ?? null}))
  return <><PageActivity action="catalog" /><TeachersPage key={subject?.slug} subject={subject} links={links} initialData={{ teachers, pagination: result.pagination }} /></>
}
