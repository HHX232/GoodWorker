'use client'

import {useRef, useState, type MouseEvent} from 'react'
import {useTranslations} from 'next-intl'
import {calendarDateFromTimestamp} from '@/shared/helpers/calendar/calendar.helpers'
import {CalendarEvent, CalendarTask} from '@/shared/types/Calendar/calendar.types'
import {TaskArchiveButton} from '../TaskArchiveButton'
import {CalendarElapsed} from '@/shared/ui/Calendar/CalendarElapsed/CalendarElapsed'
import {isLongCalendarBlock, type CalendarTimeWindow} from '@/shared/helpers/calendar/calendarElapsed'
import styles from './TaskRanges.module.scss'

export interface LinearCalendarIssue {
  id: string
  identifier: string
  title: string
  dueDate: string
  url: string
  state: {name: string; type: string}
}

export interface CalendarRangeItem {
  id: string
  title: string
  startDate: string
  endDate: string
  kind: 'event' | 'homework' | 'note'
  status?: CalendarEvent['status']
  href?: string
  onOpen?: () => void
  onContextMenu?: (event: MouseEvent) => void
  timing?: CalendarTimeWindow
}

export interface HomeworkCalItem {
  id: string
  title: string
  sendAt: string | null
  dueAt: string | null
  href?: string
}

export function getHomeworkRanges(homeworks: HomeworkCalItem[]): CalendarRangeItem[] {
  return homeworks.flatMap(homework => {
    const startDate = calendarDateFromTimestamp(homework.sendAt)
    const endDate = calendarDateFromTimestamp(homework.dueAt)
    if (!startDate || !endDate || endDate <= startDate) return []
    return [{id: `hw:${homework.id}`, title: homework.title, kind: 'homework',
      startDate, endDate, href: homework.href ?? `/homework/results/${homework.id}`}]
  })
}

interface Props {
  dates: string[]
  now?: Date
  tasks: CalendarTask[]
  issues?: LinearCalendarIssue[]
  items?: CalendarRangeItem[]
  onContextMenu?: (event: MouseEvent, task: CalendarTask) => void
  onOpen?: (id: string) => void
  onArchive?: (id: string) => void
  onSave?: (task: CalendarTask) => void
}

export function TaskRanges({dates, now = new Date(), tasks, issues = [], items = [], onOpen, onArchive, onSave, onContextMenu}: Props) {
  const t = useTranslations('calendar.taskModal')
  const drag = useRef<{id: string; date: string} | null>(null)
  const [preview, setPreview] = useState<{id: string; date: string} | null>(null)
  const segments = tasks.flatMap(task => {
    const {startDate, dueDate} = task
    if (!startDate || !dueDate || startDate > dueDate) return []
    const end = preview?.id === task.id && dates.some(date => date && date <= preview.date) ? preview.date : dueDate
    const first = dates.findIndex(date => date && startDate <= date && date <= end)
    const last = dates.reduce((index, date, i) => date && startDate <= date && date <= end ? i : index, -1)
    const timing = task.startTime && task.endTime ? {startTime: task.startTime, endTime: task.endTime} : undefined
    const showElapsed = !timing || startDate < end || isLongCalendarBlock(timing)
    return first < 0 ? [] : [{task, first, last, dueDate, timing, showElapsed}]
  })

  const otherSegments = items.flatMap(item => {
    const matches = dates.flatMap((date, i) => date && item.startDate <= date && date <= item.endDate ? [i] : [])
    if (!matches.length) return []
    return [{item, elapsedDates: matches.map(index => dates[index]), column: `${matches[0] + 1} / ${matches[matches.length - 1] + 2}`}]
  })

  if (!otherSegments.length && !segments.length && !issues.some(issue => dates.includes(issue.dueDate))) return null

  return (
    <div className={styles.lanes} style={{gridTemplateColumns: `repeat(${dates.length}, minmax(0, 1fr))`}}>
      {segments.map(({task, first, last, dueDate, timing, showElapsed}) => (
        <div key={task.id} className={`${styles.range} ${styles.taskRange}`} data-tone={task.completed ? 'completed' : task.priority} onContextMenu={event => onContextMenu?.(event, task)} style={{gridColumn: `${first + 1} / ${last + 2}`}}>
          {showElapsed && <CalendarElapsed dates={dates.slice(first, last + 1)} now={now} timing={timing} />}
          <div className={styles.taskHeading}>
            <button className={styles.title} type='button' onClick={() => onOpen?.(task.id)} title={task.title}>
              {task.title}
            </button>
            {task.completed && onArchive && <TaskArchiveButton task={task} onArchive={onArchive} />}
          </div>
          {onSave && dates.includes(dueDate) && (
            <button
              type='button'
              className={styles.handle}
              aria-label={`${t('dueDateLabel')} · ${task.title}`}
              onClick={event => {
                if (event.detail === 0) onOpen?.(task.id)
              }}
              onPointerDown={event => {
                if (event.button !== 0) return
                event.currentTarget.setPointerCapture(event.pointerId)
                drag.current = {id: task.id, date: dueDate}
              }}
              onPointerMove={event => {
                if (drag.current?.id !== task.id) return
                const row = document.elementsFromPoint(event.clientX, event.clientY)
                  .map(element => element.closest('[data-task-range-week]'))
                  .find(Boolean)
                const date = Array.from(row?.querySelectorAll<HTMLElement>('[data-task-range-date]') ?? [])
                  .find(target => {
                    const rect = target.getBoundingClientRect()
                    return rect.left <= event.clientX && event.clientX < rect.right
                  })?.dataset.taskRangeDate
                if (date && task.startDate && date >= task.startDate) {
                  drag.current.date = date
                  setPreview({id: task.id, date})
                }
              }}
              onLostPointerCapture={() => {
                drag.current = null
                setPreview(null)
              }}
              onPointerUp={() => {
                const date = drag.current?.date
                drag.current = null
                setPreview(null)
                if (date && date !== dueDate) onSave({...task, dueDate: date})
              }}
            />
          )}
        </div>
      ))}
      {otherSegments.map(({item, column, elapsedDates}) => (
        <div key={item.id} data-event-status={item.status} className={`${styles.range} ${styles[item.kind]}`} style={{gridColumn: column}} onContextMenu={item.onContextMenu}>
          <CalendarElapsed dates={elapsedDates} now={now} timing={item.timing} />
          {item.href
            ? <a className={styles.title} href={item.href} title={item.title}>{item.title}</a>
            : <button className={styles.title} type='button' onClick={item.onOpen} title={item.title}>{item.title}</button>}
        </div>
      ))}
      {issues.map(issue => {
        const column = dates.indexOf(issue.dueDate) + 1
        if (!column) return null
        return (
          <a key={issue.id} className={issue.state.type === 'completed' ? `${styles.issue} ${styles.done}` : styles.issue} style={{gridColumn: column}} href={issue.url}
            target='_blank' rel='noreferrer' aria-label={`${issue.identifier} · ${issue.title} · ${issue.state.name}`} title={`${issue.title} · ${issue.state.name}`}>
            <span>{issue.identifier}</span> {issue.title}
          </a>
        )
      })}
    </div>
  )
}
