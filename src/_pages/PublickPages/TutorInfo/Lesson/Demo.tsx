'use client'

import {useTranslations} from 'next-intl'
import {CalendarDays, NotebookPen, Presentation} from 'lucide-react'
import {TutorAction} from '../TutorAction'
import {Board} from './Board'
import {CalendarMockup} from '../../LandingPage/CalendarMockup'
import {useEffect, useState, type ReactNode} from 'react'
import {BoardExamples} from './BoardExamples'
import s from './Lesson.module.scss'

function Calendar() {
  const t = useTranslations('tutorLesson')
  return (
    <div className={s.calendar}>
      <h2>{t('schedule')}</h2>
      <p>{t('scheduleHint')}</p>
      <div className={s.schedule}>
        <CalendarMockup expanded />
      </div>
    </div>
  )
}

function Whiteboard() {
  return <Board><BoardExamples /></Board>
}

const views = [
  {name: 'board', Icon: Presentation, Panel: Whiteboard},
  {name: 'notes', Icon: NotebookPen, Panel: null},
  {name: 'calendar', Icon: CalendarDays, Panel: Calendar}
]

export function Demo({notes}: {notes: ReactNode}) {
  const t = useTranslations('tutorLesson')
  const [view, setView] = useState(views[0].name)
  useEffect(() => {
    function openBoard(event: MouseEvent) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      if (event.target instanceof Element && event.target.closest('a[href="#board"]')) setView(views[0].name)
    }
    document.addEventListener('click', openBoard)
    return () => document.removeEventListener('click', openBoard)
  }, [])

  return (
    <section className={s.demo} id="tools" aria-label={t('example')}>
      <div className={s.intro}>
        <i className={s.pupil} aria-hidden>{t('student')}</i>
        <i className={s.teacher} aria-hidden>{t('teacher')}</i>
        <h2>{t('tools')}</h2>
        <p>{t('toolsLead')}</p>
        <div className={s.lessonButtons}>
          <TutorAction intent="lesson" className={s.primary}>{t('start')}</TutorAction>
          <TutorAction intent="offer" className={s.secondary}>{t('create')}</TutorAction>
        </div>
      </div>
      <div className={s.board} id="board">
        <div className={s.modes} role='group' aria-label={t('sections')}>
          {views.map(({name, Icon}) => (
            <button key={name} onClick={() => setView(name)} aria-pressed={view === name}>
              <Icon size={20} aria-hidden />
              {t(name)}
            </button>
          ))}
        </div>
      {views.map(({name, Panel}) => (
        <div key={name} hidden={view !== name}>
          {Panel ? <Panel /> : notes}
        </div>
      ))}
      </div>
    </section>
  )
}
