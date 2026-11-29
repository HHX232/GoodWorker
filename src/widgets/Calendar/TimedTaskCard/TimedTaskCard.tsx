'use client'

import {useRef, useState, type CSSProperties, type MouseEvent, type ReactNode} from 'react'
import {useTranslations} from 'next-intl'
import {DAY_END_HOUR, HOUR_HEIGHT, getEventHeight, getEventTop, layoutDayEvents, minutesToTime, timeToMinutes, type CalendarGridHours} from '@/shared/helpers/calendar/calendar.helpers'
import {getCalendarEventPalette} from '@/shared/helpers/calendar/calendarEventPalette'
import {isLongCalendarBlock} from '@/shared/helpers/calendar/calendarElapsed'
import {CalendarElapsed} from '@/shared/ui/Calendar/CalendarElapsed/CalendarElapsed'
import {CalendarBlockDetails, getCalendarParticipants} from '@/shared/ui/Calendar/CalendarEventCard/CalendarBlockDetails'
import type {CalendarEvent, CalendarTask} from '@/shared/types/Calendar/calendar.types'
import {TaskArchiveButton} from '../TaskArchiveButton'
import styles from './TimedTaskCard.module.scss'

const STEP_MINUTES = 15

type TimedTask = CalendarTask & {dueDate: string; startTime: string; endTime: string}

const CLOCK_TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/

export function invalidTaskSchedule({startDate, dueDate, startTime, endTime}: Pick<CalendarTask, 'startDate' | 'dueDate' | 'startTime' | 'endTime'>) {
  if (startDate && (!dueDate || startDate > dueDate)) return true
  if (!startTime && !endTime) return false
  if (!dueDate || !startTime || !endTime || !CLOCK_TIME.test(startTime) || !CLOCK_TIME.test(endTime)) return true
  return (!startDate || startDate === dueDate) && startTime >= endTime
}

export function isTimedTask(task: CalendarTask): task is TimedTask {
  return !!(task.dueDate && task.startTime && task.endTime && !invalidTaskSchedule(task))
}

export function isTimedMultiDayTask(task: CalendarTask): task is TimedTask & {startDate: string} {
  return isTimedTask(task) && !!task.startDate && task.startDate < task.dueDate && task.startTime < task.endTime
}

export function isTimedMultiDayEvent(event: CalendarEvent): event is CalendarEvent & {endDate: string} {
  return event.noteType !== 'note' && !!event.endDate && event.date < event.endDate && CLOCK_TIME.test(event.startTime) &&
    CLOCK_TIME.test(event.endTime) && event.startTime < event.endTime
}

function intersectsWeek(week: string[], start: string, end: string) {
  return week.some(day => start <= day && day <= end)
}

function timeWindow(task: TimedTask, date: string) {
  if (task.startTime < task.endTime) return {startTime: task.startTime, endTime: task.endTime}
  return {
    startTime: date === task.startDate ? task.startTime : '00:00',
    endTime: date === task.dueDate ? task.endTime : '24:00'
  }
}

export function layoutCalendarDay(events: CalendarEvent[], tasks: CalendarTask[], date: string) {
  const scheduledTasks = tasks.filter(isTimedTask).filter(task => (task.startDate || task.dueDate) <= date && date <= task.dueDate)
  const taskSlots: CalendarEvent[] = scheduledTasks.map(task => ({
    id: `task:${task.id}`,
    date,
    title: task.title,
    color: 'purple',
    ...timeWindow(task, date),
  }))
  const bySlot = new Map(taskSlots.map((slot, index) => [slot, scheduledTasks[index]]))
  return layoutDayEvents([...events, ...taskSlots]).map(layout => ({...layout, task: bySlot.get(layout.event)}))
}

interface RangeTiming {
  start: string
  end: string
  startTime: string
  endTime: string
}

interface BlockProps {
  title: string
  timing: RangeTiming
  displayStartTime?: string
  displayEndTime?: string
  tone: string
  color?: CSSProperties
  eventStatus?: CalendarEvent['status']
  gridHours?: CalendarGridHours
  week?: string[]
  col?: number
  cols?: number
  onOpen: () => void
  onSave?: (date: string, time: string) => void
  onContextMenu?: (event: MouseEvent) => void
  actions?: ReactNode
  date: string
  now: Date
  participants?: string[]
  subject?: string
  description?: string
}

function TimedRangeBlock({
  title, timing, displayStartTime = timing.startTime, displayEndTime = timing.endTime,
  tone, color, eventStatus, gridHours, week, col = 0, cols = 1, onOpen, onSave, onContextMenu, actions, date, now, participants, subject, description,
}: BlockProps) {
  const t = useTranslations('calendar')
  const drag = useRef<{x: number; y: number; date: string; time: string} | null>(null)
  const [preview, setPreview] = useState<{date: string; time: string} | null>(null)
  const endTime = preview?.time && preview.time >= displayStartTime ? preview.time : displayEndTime
  const activeEnd = preview?.date ?? timing.end
  const widthStart = week?.findIndex(day => day >= timing.start) ?? 0
  const widthEnd = week?.filter(day => day <= activeEnd).length ?? 0
  const weekLength = week?.length ?? 1
  const left = week ? `calc(${widthStart * 100 / weekLength}% + 3px)` : 3 + col * 10
  const right = week ? `calc(${(weekLength - widthEnd) * 100 / weekLength}% + 3px)` : 3 + (cols - 1 - col) * 14

  const duration = getEventHeight(displayStartTime, endTime)
  const displayTiming = {startTime: displayStartTime, endTime}
  const elapsedDates = week?.slice(widthStart, widthEnd) ?? [date]
  const showElapsed = timing.start < activeEnd || isLongCalendarBlock(displayTiming)
  const tooltip = [title, `${displayStartTime}–${endTime}`, ...(participants ?? []), subject, description].filter(Boolean).join(' · ')

  return (
    <div
      data-event='true'
      data-timed-week-span={week ? '' : undefined}
      data-task-tone={tone}
      data-event-status={eventStatus}
      data-calendar-progress={showElapsed ? '' : undefined}
      className={styles.card}
      style={{
        ...color,
        top: Math.max(0, getEventTop(displayStartTime, gridHours?.startHour)),
        height: week ? duration : Math.max(24, duration),
        left,
        right,
        zIndex: preview ? 21 : week ? 1 : 2 + col,
      }}
      onClick={event => {
        event.stopPropagation()
        if (week && !(event.target as Element).closest('button')) onOpen()
      }}
      onContextMenu={onContextMenu}
    >
      {showElapsed && <CalendarElapsed dates={elapsedDates} now={now} timing={displayTiming} />}
      <div className={styles.label}>
        <button
          type='button'
          className={styles.title}
          title={tooltip}
          onClick={onOpen}
        >
          {title}
          <span className={styles.time}>{displayStartTime}–{endTime}</span>
        </button>
        {actions}
      </div>
      {duration >= 74 && (!!participants?.length || subject || description) && (
        <div className={styles.metadata}>
          <CalendarBlockDetails participants={participants} subject={subject} description={description} />
        </div>
      )}
      {preview && <span className={styles.preview}>{preview.date} · {preview.time}</span>}
      {onSave && (
        <button
          type='button'
          className={styles.handle}
          aria-label={`${t('taskTimeEnd')} · ${title}`}
          onClick={event => { if (event.detail === 0) onOpen() }}
          onPointerDown={event => {
            if (event.button !== 0) return
            event.currentTarget.setPointerCapture(event.pointerId)
            drag.current = {x: event.clientX, y: event.clientY, date: timing.end, time: timing.endTime}
          }}
          onPointerMove={event => {
            const current = drag.current
            if (!current) return
            const grid = event.currentTarget.closest('[data-task-range-week]') ?? event.currentTarget.closest('[data-task-time-date]')
            const track = document.elementsFromPoint(event.clientX, event.clientY)
              .map(element => element.closest<HTMLElement>('[data-task-time-date]'))
              .find(element => element && grid?.contains(element))
            const day = track?.dataset.taskTimeDate
            const maxMinutes = Math.min(1439, (gridHours?.endHour ?? DAY_END_HOUR) * 60)
            if (day && day >= timing.start && (day === timing.end || Math.abs(event.clientX - current.x) >= 4) &&
                (day > timing.start || timeToMinutes(timing.startTime) < maxMinutes)) current.date = day
            const delta = Math.round((event.clientY - current.y) * 60 / HOUR_HEIGHT / STEP_MINUTES) * STEP_MINUTES
            const minMinutes = week || current.date === timing.start ? timeToMinutes(timing.startTime) + 1 : 0
            const minutes = Math.max(minMinutes, Math.min(maxMinutes, timeToMinutes(timing.endTime) + delta))
            current.time = minutesToTime(minutes)
            setPreview({date: current.date, time: current.time})
          }}
          onLostPointerCapture={() => {
            drag.current = null
            setPreview(null)
          }}
          onPointerUp={() => {
            const current = drag.current
            drag.current = null
            setPreview(null)
            if (!current || (current.date === timing.end && current.time === timing.endTime)) return
            onSave(current.date, current.time)
          }}
        />
      )}
    </div>
  )
}

interface Props {
  task: TimedTask
  date: string
  col?: number
  cols?: number
  week?: string[]
  now?: Date
  gridHours?: CalendarGridHours
  onOpen: (id: string) => void
  onSave?: (task: CalendarTask) => void
  onArchive?: (id: string) => void
  onContextMenu?: (event: MouseEvent, task: CalendarTask) => void
}

export function TimedTaskCard({task, date, col, cols, week, now = new Date(), gridHours, onOpen, onSave, onContextMenu, onArchive}: Props) {
  const start = task.startDate || task.dueDate
  if (week && !intersectsWeek(week, start, task.dueDate)) return null
  const window = timeWindow(task, date)
  const canResize = week ? week.includes(task.dueDate) : date === task.dueDate
  return (
    <TimedRangeBlock
      title={task.title}
      date={date}
      now={now}
      gridHours={gridHours}
      description={task.description}
      timing={{start, end: task.dueDate, startTime: task.startTime, endTime: task.endTime}}
      displayStartTime={window.startTime}
      displayEndTime={window.endTime}
      tone={task.completed ? 'completed' : task.priority ?? 'neutral'}
      week={week}
      col={col}
      cols={cols}
      onOpen={() => onOpen(task.id)}
      onSave={onSave && canResize ? (dueDate, endTime) => onSave({
        ...task,
        startDate: task.startDate || (dueDate !== task.dueDate ? task.dueDate : undefined),
        dueDate,
        endTime,
      }) : undefined}
      onContextMenu={onContextMenu ? event => onContextMenu(event, task) : undefined}
      actions={onArchive && <TaskArchiveButton task={task} onArchive={onArchive} />}
    />
  )
}

interface EventRangeProps {
  event: CalendarEvent & {endDate: string}
  week: string[]
  now?: Date
  gridHours?: CalendarGridHours
  onOpen: (event: CalendarEvent) => void
  onEventContextMenu?: (event: MouseEvent, item: CalendarEvent) => void
  onSave?: (event: CalendarEvent) => void
}

export function TimedEventRangeCard({event, week, now = new Date(), gridHours, onOpen, onSave, onEventContextMenu}: EventRangeProps) {
  if (!intersectsWeek(week, event.date, event.endDate)) return null
  const palette = getCalendarEventPalette(event)
  const color = {
    '--task-stroke': palette.border,
    '--task-bg': palette.bg,
    '--task-label': palette.border,
    '--task-ink': palette.title,
  } as CSSProperties
  const canResize = week.includes(event.endDate) && event.status !== 'completed' && event.status !== 'cancelled'
  return (
    <TimedRangeBlock
      title={event.title}
      date={event.date}
      now={now}
      gridHours={gridHours}
      participants={getCalendarParticipants(event)}
      subject={event.subject}
      description={event.description}
      onContextMenu={onEventContextMenu ? mouseEvent => onEventContextMenu(mouseEvent, event) : undefined}
      timing={{start: event.date, end: event.endDate, startTime: event.startTime, endTime: event.endTime}}
      tone='event'
      eventStatus={event.status ?? 'scheduled'}
      color={color}
      week={week}
      onOpen={() => onOpen(event)}
      onSave={onSave && canResize ? (date, endTime) => onSave({
        ...event,
        endDate: date === event.date ? undefined : date,
        endTime,
      }) : undefined}
    />
  )
}
