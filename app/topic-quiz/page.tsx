import {QuizPicker} from '@/widgets/TopicQuiz/QuizPicker'
import {todayFont} from '@/shared/lib/today/todayFont'
import styles from '@/widgets/TopicQuiz/Quiz.module.scss'

export const metadata = {title: 'Тесты по школьной программе | GoodWorker'}
export default function TopicQuizPage() {
  return (
    <main data-study-home className={todayFont.variable + ' ' + styles.page}>
      <QuizPicker />
    </main>
  )
}
