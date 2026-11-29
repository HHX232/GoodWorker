'use client'

import {
  DAY_START_HOUR,
  HOUR_HEIGHT,
  EVENT_COLORS,
  formatDateKey,
  getCalendarGridHours,
  getCurrentTimeTop,
  getEventHeight,
  getEventTop,
  getEventsForDay,
  isToday,
  minutesToTime,
  timeToMinutes,
} from '@/shared/helpers/calendar/calendar.helpers'
import {LUNCH_BREAKS} from '@/shared/helpers/calendar/calendar.mock'
import {CalendarEvent, CalendarTask} from '@/shared/types/Calendar/calendar.types'
import {useCalendarClock} from '@/shared/ui/Calendar/CalendarElapsed/CalendarElapsed'
import {CalendarEventCard} from '@/shared/ui/Calendar/CalendarEventCard/CalendarEventCard'
import {useLocale, useTranslations} from 'next-intl'
import {useCallback, useEffect, useRef, useState} from 'react'
import {CalendarTaskModal} from '../Modals/CalendarTaskModal/CalendarTaskModal'
import {TimedTaskCard, isTimedTask, isTimedMultiDayEvent, layoutCalendarDay} from '../TimedTaskCard/TimedTaskCard'
import {TaskRanges, type CalendarRangeItem} from '../MonthCalendar/TaskRanges'
import {selectionStyle, useCalendarRangeSelection} from '../useCalendarRangeSelection'
import styles from './DayCalendar.module.scss'

interface DayCalendarDragState {
  event: CalendarEvent
  duration: number
  grabOffsetY: number
  currentTop: number
  startMin: number
  endMin: number
}

interface DayCalendarProps {
  day: Date
  events: CalendarEvent[]
  tasks: CalendarTask[]
  rangeItems?: CalendarRangeItem[]
  onTaskArchive?: (id: string) => void
  onTaskContextMenu?: (event: React.MouseEvent, task: CalendarTask) => void
  onEventClick: (event: CalendarEvent) => void
  onEventContextMenu?: (event: React.MouseEvent, item: CalendarEvent) => void
  onCellClick: (date: string, startTime: string, endTime: string, endDate?: string) => void
  onTaskOpen?: (id: string) => void
  onTaskToggle: (taskId: string) => void
  onTaskSave: (task: CalendarTask) => void
  onEventUpdate?: (event: CalendarEvent) => void
  paymentDueEventIds?: Set<string>
}

export function DayCalendar({
  day,
  events,
  tasks,
  onEventClick,
  onEventContextMenu,
  onCellClick,
  onTaskToggle,
  onTaskOpen,
  onTaskContextMenu,
  onTaskArchive,
  rangeItems,
  onTaskSave,
  onEventUpdate,
  paymentDueEventIds,
}: DayCalendarProps) {
  const t = useTranslations('calendar')
  const tTask = useTranslations('calendar.taskModal')
  const locale = useLocale()
  const intlLocale = locale === 'ru' ? 'ru-RU' : 'en-US'

  const PRIORITY_MAP = {
    low: {label: tTask('priorityLow'), bg: '#EAF3DE', color: '#3B6D11'},
    medium: {label: tTask('priorityMedium'), bg: '#FAEEDA', color: '#633806'},
    high: {label: tTask('priorityHigh'), bg: '#FCEBEB', color: '#A32D2D'}
  }

  const now = useCalendarClock()
  const [hoverTop, setHoverTop] = useState<number | null>(null)
  const [activeTask, setActiveTask] = useState<CalendarTask | null>(null)
  const [dragState, setDragState] = useState<DayCalendarDragState | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const suppressClickRef = useRef<string | null>(null)

  const dateKey = formatDateKey(day)
  const timedRanges = events.filter(event => isTimedMultiDayEvent(event) && event.date <= dateKey && dateKey <= event.endDate)
  const dayEvents = [
    ...getEventsForDay(events, dateKey).filter(event => !event.endDate || event.endDate <= event.date),
    ...timedRanges,
  ]
  const layout = layoutCalendarDay(dayEvents, tasks, dateKey)
  const gridHours = getCalendarGridHours(layout.map(entry => entry.event))
  const {startHour, endHour} = gridHours
  const hours = Array.from({length: endHour - startHour}, (_, i) => startHour + i)
  const nowTop = getCurrentTimeTop(now, gridHours)
  const {selection, gridHandlers, handleCellClick} = useCalendarRangeSelection(onCellClick, !dragState, gridHours)

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = startHour < DAY_START_HOUR ? 0 : HOUR_HEIGHT / 2
  }, [startHour])

  const headerRanges = rangeItems?.filter(item => !timedRanges.some(event => item.id === `event:${event.id}`))
  const isWeekend = day.getDay() === 0 || day.getDay() === 6
  const showNowLine = isToday(day)

  const dayTasks = tasks.filter(t => !isTimedTask(t) && (!t.dueDate || ((t.startDate || t.dueDate) <= dateKey && dateKey <= t.dueDate)))
  const openTask = (taskId: string) => {
    if (onTaskOpen) onTaskOpen(taskId)
    else setActiveTask(tasks.find(task => task.id === taskId) ?? null)
  }

  const lunchTop = getEventTop(LUNCH_BREAKS.startTime, startHour)
  const lunchHeight = getEventHeight(LUNCH_BREAKS.startTime, LUNCH_BREAKS.endTime)

  const handleCardDragStart = useCallback((event: CalendarEvent, grabOffsetY: number) => {
    if (event.status === 'completed' || event.status === 'cancelled') return
    const duration = timeToMinutes(event.endTime) - timeToMinutes(event.startTime)
    setDragState({
      event,
      duration,
      grabOffsetY,
      currentTop: getEventTop(event.startTime, startHour),
      startMin: timeToMinutes(event.startTime),
      endMin: timeToMinutes(event.endTime),
    })
  }, [startHour])

  useEffect(() => {
    if (!dragState) return
    document.body.style.setProperty('cursor', 'grabbing')

    const handleMouseMove = (e: MouseEvent) => {
      if (!bodyRef.current) return
      const bodyRect = bodyRef.current.getBoundingClientRect()
      const relY = e.clientY - bodyRect.top + bodyRef.current.scrollTop
      const rawTop = relY - dragState.grabOffsetY
      const halfH = HOUR_HEIGHT / 2
      const totalH = (endHour - startHour) * HOUR_HEIGHT
      const cardH = Math.max((dragState.duration / 60) * HOUR_HEIGHT, 24)
      const snappedTop = Math.round(rawTop / halfH) * halfH
      const clampedTop = Math.max(0, Math.min(totalH - cardH, snappedTop))
      const startMin = Math.round((clampedTop / HOUR_HEIGHT) * 60) + startHour * 60
      const endMin = Math.min(24 * 60 - 1, endHour * 60, startMin + dragState.duration)
      setDragState((prev) => prev ? {...prev, currentTop: clampedTop, startMin, endMin} : null)
    }

    const handleMouseUp = () => {
      if (dragState) {
        const changed = dragState.startMin !== timeToMinutes(dragState.event.startTime)
        if (changed && onEventUpdate) {
          suppressClickRef.current = dragState.event.id
          onEventUpdate({
            ...dragState.event,
            date: dateKey,
            startTime: minutesToTime(dragState.startMin),
            endTime: minutesToTime(dragState.endMin),
          })
          setTimeout(() => { suppressClickRef.current = null }, 150)
        }
      }
      setDragState(null)
      document.body.style.removeProperty('cursor')
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setDragState(null); document.body.style.removeProperty('cursor') }
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.removeProperty('cursor')
    }
  }, [dragState, onEventUpdate, dateKey, startHour, endHour])

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragState) return
    const rect = e.currentTarget.getBoundingClientRect()
    const relY = e.clientY - rect.top
    setHoverTop(Math.round(relY / (HOUR_HEIGHT / 2)) * (HOUR_HEIGHT / 2))
  }

  const selected = selectionStyle(selection, dateKey, startHour)

  return (
    <div className={styles.root}>
      {/* Шапка */}
      <div className={styles.dayHeader}>
        <div className={styles.timeGutter} />
        <div className={styles.dayHead}>
          <span className={styles.dayName}>{day.toLocaleDateString(intlLocale, {weekday: 'long'})}</span>
          <span className={`${styles.dayNum} ${isToday(day) ? styles.today : ''}`}>{day.getDate()}</span>
          {dayEvents.length > 0 && <span className={styles.eventCount}>{t('eventsCount', {count: dayEvents.length})}</span>}
        </div>
      </div>

      {/* ── Блок тасков ── */}
      {dayTasks.length > 0 && (
        <div className={styles.tasksPanel}>
          <div className={styles.tasksPanelGutter} />
          <div className={styles.tasksList}>
            <span className={styles.tasksLabel}>{t('tasksLabel')}</span>
            {dayTasks.map((task) => (
              <button
                key={task.id}
                className={`${styles.taskChip} ${task.completed ? styles.taskChipDone : ''}`}
                onClick={() => openTask(task.id)}
                onContextMenu={event => onTaskContextMenu?.(event, task)}
              >
                <span className={`${styles.taskDot} ${task.completed ? styles.taskDotDone : ''}`} />
                <span className={styles.taskChipTitle}>{task.title}</span>
                {task.priority && (
                  <span
                    className={styles.taskPriorityBadge}
                    style={{
                      background: PRIORITY_MAP[task.priority].bg,
                      color: PRIORITY_MAP[task.priority].color
                    }}
                  >
                    {PRIORITY_MAP[task.priority].label}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      <TaskRanges now={now} dates={[dateKey]} tasks={[]} items={headerRanges} />

      {/* Тело */}
      <div className={styles.body} ref={bodyRef}>
        <div className={styles.grid} {...gridHandlers}>
          <div className={styles.timeCol}>
            {hours.map((h) => (
              <div key={h} className={styles.timeSlot}>
                <span className={styles.timeLabel}>{h}:00</span>
              </div>
            ))}
          </div>

          <div
            className={`${styles.dayTrack} ${isWeekend ? styles.weekend : ''} ${dragState ? styles.dragging : ''}`}
            data-task-time-date={dateKey}
            onClick={handleCellClick}
            onMouseMove={handleMouseMove}
            onMouseLeave={() => { if (!dragState) setHoverTop(null) }}
          >
            {hours.map((h) => (
              <div key={h} className={styles.hourLine} style={{top: (h - startHour) * HOUR_HEIGHT}} />
            ))}
            {hours.map((h) => (
              <div
                key={`h${h}`}
                className={styles.halfLine}
                style={{top: (h - startHour) * HOUR_HEIGHT + HOUR_HEIGHT / 2}}
              />
            ))}

            {selected && <div className={styles.selection} style={selected} data-calendar-selection />}
            {!selection && !dragState && hoverTop !== null && <div className={styles.hoverGhost} style={{top: hoverTop}} />}

            {dragState && (() => {
              const colors = EVENT_COLORS[dragState.event.color] ?? EVENT_COLORS.purple
              const ghostH = Math.max((dragState.duration / 60) * HOUR_HEIGHT, 24)
              const tooltipBelow = dragState.currentTop < 44
              return (
                <div
                  className={styles.dragGhost}
                  style={{top: dragState.currentTop, height: ghostH, background: colors.bg, borderColor: colors.border}}
                >
                  <div className={`${styles.dragTooltip} ${tooltipBelow ? styles.dragTooltipBelow : ''}`}>
                    <span className={styles.dragTime}>
                      {minutesToTime(dragState.startMin)} – {minutesToTime(dragState.endMin)}
                    </span>
                    <span className={styles.dragDate}>
                      {day.toLocaleDateString(intlLocale, {weekday: 'short', day: 'numeric', month: 'short'})}
                    </span>
                  </div>
                </div>
              )
            })()}

            <div className={styles.lunchBreak} style={{top: lunchTop, height: lunchHeight}}>
              <svg width='11' height='11' viewBox='0 0 24 24' fill='none'>
                <path
                  d='M18 8h1a4 4 0 010 8h-1M2 8h16v9a4 4 0 01-4 4H6a4 4 0 01-4-4V8zM6 2v4M10 2v4M14 2v4'
                  stroke='#bbb'
                  strokeWidth='1.6'
                  strokeLinecap='round'
                />
              </svg>
              <span className={styles.lunchLabel}>{t('lunch')}</span>
            </div>

            {layout.map(({event, task, col, cols}) => task ? (
              <TimedTaskCard
                key={event.id}
                task={task}
                date={dateKey}
                now={now}
                gridHours={gridHours}
                col={col}
                cols={cols}
                onOpen={openTask}
                onSave={onTaskSave}
                onArchive={onTaskArchive}
                onContextMenu={onTaskContextMenu}
              />
            ) : (
              <CalendarEventCard
                key={event.id}
                event={event}
                date={dateKey}
                now={now}
                gridHours={gridHours}
                onContextMenu={onEventContextMenu}
                onClick={onEventClick}
                col={col}
                cols={cols}
                onDragStart={isTimedMultiDayEvent(event) ? undefined : handleCardDragStart}
                isDragging={dragState?.event.id === event.id}
                suppressClickRef={suppressClickRef}
                paymentDue={paymentDueEventIds?.has(event.id) ?? false}
              />
            ))}

            {isWeekend && dayEvents.length === 0 && <div className={styles.freeDay}>{t('weekend')}</div>}

            {showNowLine && (
              <div className={styles.nowLine} style={{top: nowTop}}>
                <div className={styles.nowDot} />
                <div className={styles.nowBar} />
              </div>
            )}
          </div>
        </div>
      </div>
      <CalendarTaskModal
        task={activeTask}
        onClose={() => setActiveTask(null)}
        onToggle={(id) => {
          onTaskToggle(id)
          setActiveTask((prev) => (prev ? {...prev, completed: !prev.completed} : null))
        }}
        onSave={(updated) => {
          onTaskSave(updated)
          setActiveTask(updated)
        }}
      />
    </div>
  )
}
