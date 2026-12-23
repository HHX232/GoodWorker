import {Demo} from '@/_pages/PublickPages/TutorInfo/Lesson/Demo'
import {todayFont} from '@/shared/lib/today/todayFont'
import {Hero} from '@/_pages/PublickPages/TutorInfo/Lesson/Hero'
import {Comparison} from '@/_pages/PublickPages/TutorInfo/Lesson/Comparison'
import {ArrowUpRight} from 'lucide-react'
import {TutorAction} from '@/_pages/PublickPages/TutorInfo/TutorAction'
import {Notes} from '@/_pages/PublickPages/TutorInfo/Lesson/Notes'
import s from '@/_pages/PublickPages/TutorInfo/Lesson/Page.module.scss'

export const metadata = {
  title: 'Уроки на интерактивной доске для репетиторов',
  description: 'Попробуйте доску без регистрации. Видеосвязь, календарь, конспекты и размещение предложений бесплатны.'
}

export default function LessonPage() {
  return (
    <main className={s.lesson + ' ' + todayFont.variable} lang='ru'>
      <Hero />
      <Demo notes={<Notes />} />
      <Comparison />
      <section className={s.offer}>
        <h2>Есть места для новых учеников?</h2>
        <p>Вы назначаете цену и длительность урока. Ученик видит условия до первого звонка.</p>
        <TutorAction intent="offer" className={s.create}>
          Разместить предложение бесплатно <ArrowUpRight size={20} aria-hidden />
        </TutorAction>
      </section>
    </main>
  )
}
