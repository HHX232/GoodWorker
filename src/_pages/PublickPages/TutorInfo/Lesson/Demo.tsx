'use client'

import {CalendarDays, NotebookPen, Presentation} from 'lucide-react'
import {TutorAction} from '../TutorAction'
import {Board} from './Board'
import {CalendarMockup} from '../../LandingPage/CalendarMockup'
import {useEffect, useState, type ReactNode} from 'react'
import {BoardExamples} from './BoardExamples'
import s from './Lesson.module.scss'

function Calendar() {
  return (
    <div className={s.calendar}>
      <h2>Расписание занятий</h2>
      <p>Нажмите на свободное время или перетащите занятие. Изменения видны только вам.</p>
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
  {name: 'Доска', Icon: Presentation, Panel: Whiteboard},
  {name: 'Конспект', Icon: NotebookPen, Panel: null},
  {name: 'Календарь', Icon: CalendarDays, Panel: Calendar}
]

export function Demo({notes}: {notes: ReactNode}) {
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
    <section className={s.demo} id="tools" aria-label="Пример урока">
      <div className={s.intro}>
        <i className={s.pupil} aria-hidden>Ученик</i>
        <i className={s.teacher} aria-hidden>Репетитор</i>
        <h2>Всё для онлайн-урока</h2>
        <p>Рисуйте вместе на доске, назначайте уроки в календаре<br /> и сохраняйте решения в конспекте.</p>
        <div className={s.lessonButtons}>
          <TutorAction intent="lesson" className={s.primary}>Провести урок</TutorAction>
          <TutorAction intent="offer" className={s.secondary}>Создать предложение</TutorAction>
        </div>
      </div>
      <div className={s.board} id="board">
        <div className={s.modes} role='group' aria-label='Разделы урока'>
          {views.map(({name, Icon}) => (
            <button key={name} onClick={() => setView(name)} aria-pressed={view === name}>
              <Icon size={20} aria-hidden />
              {name}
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
