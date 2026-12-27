import {TutorTools} from '@/_pages/PublickPages/LandingPage/TutorTools'
import {useLocale, useTranslations} from 'next-intl'
import {Demo} from '@/_pages/PublickPages/TutorInfo/Lesson/Demo'
import {todayFont} from '@/shared/lib/today/todayFont'
import {Hero} from '@/_pages/PublickPages/TutorInfo/Lesson/Hero'
import {Comparison} from '@/_pages/PublickPages/TutorInfo/Lesson/Comparison'
import {ArrowUpRight} from 'lucide-react'
import {TutorAction} from '@/_pages/PublickPages/TutorInfo/TutorAction'
import {Notes} from '@/_pages/PublickPages/TutorInfo/Lesson/Notes'
import s from '@/_pages/PublickPages/TutorInfo/Lesson/Page.module.scss'

import {tutorMetadata} from '../metadata'

export function generateMetadata() {
  return tutorMetadata('lesson')
}

export default function LessonPage() {
  const t = useTranslations('tutorLesson')
  return (
    <main className={s.lesson + ' ' + todayFont.variable} lang={useLocale()}>
      <Hero />
      <Demo notes={<Notes />} />
      <TutorTools />
      <Comparison />
      <section className={s.offer}>
        <h2>{t('offerHeading')}</h2>
        <p>{t('offerDetails')}</p>
        <TutorAction intent="offer" className={s.create}>
          {t('publish')} <ArrowUpRight size={20} aria-hidden />
        </TutorAction>
      </section>
    </main>
  )
}
