import {notFound} from 'next/navigation'
import {activeSubjects, teacherSubjects} from '@/shared/lib/seo/teacherSubjects'
import Catalog from '../Catalog'

type Props = {params: Promise<{subject: string}>}

async function resolveSubject({params}: Props) {
  const {subject} = await params
  const item = (await teacherSubjects()).find(item => item.slug === subject) ?? notFound()
  return {slug: item.slug, title: item.title}
}

export async function generateMetadata(props: Props) {
  const subject = await resolveSubject(props)
  const available = (await activeSubjects()).some(item => item.slug === subject.slug)
  return {
    title: subject.title,
    description: `${subject.title}. Сравните цены и отзывы, выберите преподавателя и занимайтесь по видеосвязи с интерактивной доской на GoodWorker.`,
    alternates: {canonical: '/teachers/' + subject.slug},
    robots: {index: available, follow: true},
  }
}

export default async function SubjectPage(props: Props) {
  return <Catalog subject={await resolveSubject(props)} />
}
