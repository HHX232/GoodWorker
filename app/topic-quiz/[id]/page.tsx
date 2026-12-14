import {QuizPlayer} from '@/widgets/TopicQuiz/QuizPlayer'
import {todayFont} from '@/shared/lib/today/todayFont'
import {activeSubjects} from '@/shared/lib/seo/teacherSubjects'
import styles from '@/widgets/TopicQuiz/Quiz.module.scss'

export const metadata = {title: 'Пройти тест | GoodWorker', robots: {index: false, follow: false}}
export default async function TopicQuizPlay({params}: {params: Promise<{id: string}>}) {
  const {id} = await params
  const subjects = await activeSubjects().catch(() => [])
  return (
    <main data-study-home className={todayFont.variable + ' ' + styles.page}>
      <QuizPlayer key={id} id={id} tutors={subjects.map((s) => s.slug)} />
    </main>
  )
}
