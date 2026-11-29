'use client'

import {
  getLocaleDayShorts,
  DAY_START_HOUR,
  HOUR_HEIGHT,
  formatDateKey,
  getCalendarGridHours,
  getCurrentTimeTop,
  getEventHeight,
  getEventTop,
  getEventsForDay,
  isToday,
  minutesToTime,
  timeToMinutes,
  EVENT_COLORS,
} from '@/shared/helpers/calendar/calendar.helpers'
import {LUNCH_BREAKS} from '@/shared/helpers/calendar/calendar.mock'
import {CalendarEvent, CalendarTask} from '@/shared/types/Calendar/calendar.types'
import {useCalendarClock} from '@/shared/ui/Calendar/CalendarElapsed/CalendarElapsed'
import {CalendarEventCard} from '@/shared/ui/Calendar/CalendarEventCard/CalendarEventCard'
import {useLocale, useTranslations} from 'next-intl'
import {useCallback, useEffect, useMemo, useRef, useState} from 'react'
import {TaskRanges, type LinearCalendarIssue, type CalendarRangeItem} from '../MonthCalendar/TaskRanges'
import {TimedTaskCard, TimedEventRangeCard, isTimedTask, isTimedMultiDayTask, isTimedMultiDayEvent, layoutCalendarDay} from '../TimedTaskCard/TimedTaskCard'
import {selectionStyle, useCalendarRangeSelection} from '../useCalendarRangeSelection'
import styles from './WeekCalendar.module.scss'

interface DragState {
  event: CalendarEvent
  duration: number
  grabOffsetY: number
  currentCol: number
  currentTop: number
  currentDate: string
  startMin: number
  endMin: number
}

interface WeekCalendarProps {
  weekDays: Date[]
  events: CalendarEvent[]
  tasks?: CalendarTask[]
  issues?: LinearCalendarIssue[]
  onTaskOpen?: (id: string) => void
  onTaskSave?: (task: CalendarTask) => void
  rangeItems?: CalendarRangeItem[]
  onTaskArchive?: (id: string) => void
  onTaskContextMenu?: (event: React.MouseEvent, task: CalendarTask) => void
  onEventClick: (event: CalendarEvent) => void
  onEventContextMenu?: (event: React.MouseEvent, item: CalendarEvent) => void
  onCellClick: (date: string, startTime: string, endTime: string, endDate?: string) => void
  onEventUpdate?: (event: CalendarEvent) => void
  paymentDueEventIds?: Set<string>
}

export function WeekCalendar({weekDays, events, tasks = [], issues, rangeItems, onTaskOpen, onTaskSave, onTaskArchive, onTaskContextMenu, onEventClick, onEventContextMenu, onCellClick, onEventUpdate, paymentDueEventIds}: WeekCalendarProps) {
  const t = useTranslations('calendar')
  const locale = useLocale()
  const intlLocale = locale === 'ru' ? 'ru-RU' : 'en-US'
  const dayShorts = useMemo(() => getLocaleDayShorts(locale), [locale])
  const now = useCalendarClock()
  const [hoverSlot, setHoverSlot] = useState<{col: number; top: number} | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const [dragState, setDragState] = useState<DragState | null>(null)
  const suppressClickRef = useRef<string | null>(null)

  const todayIndex = weekDays.findIndex((d) => isToday(d))
  const weekDates = weekDays.map(formatDateKey)
  const weekStart = weekDates[0]
  const weekEnd = weekDates[weekDates.length - 1]
  const gridTasks = tasks.filter(task => !isTimedMultiDayTask(task))
  const weekTasks = tasks.filter(isTimedMultiDayTask).filter(task => task.startDate <= weekEnd && task.dueDate >= weekStart)
  const weekEvents = events.filter(isTimedMultiDayEvent).filter(event => event.date <= weekEnd && event.endDate >= weekStart)
  const weekEventRangeIds = new Set(weekEvents.map(event => `event:${event.id}`))
  const days = weekDates.map(dateKey => {
    const dayEvents = getEventsForDay(events, dateKey).filter(event => !event.endDate || event.endDate <= event.date)
    return {dateKey, dayEvents, layout: layoutCalendarDay(dayEvents, gridTasks, dateKey)}
  })
  const gridHours = getCalendarGridHours([
    ...days.flatMap(day => day.layout.map(entry => entry.event)),
    ...weekEvents,
    ...weekTasks,
  ])
  const {startHour, endHour} = gridHours
  const hours = Array.from({length: endHour - startHour}, (_, i) => startHour + i)
  const nowTop = getCurrentTimeTop(now, gridHours)
  const {selection, gridHandlers, handleCellClick} = useCalendarRangeSelection(onCellClick, !dragState, gridHours)

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = startHour < DAY_START_HOUR ? 0 : HOUR_HEIGHT / 2
  }, [startHour])

  const lunchTop = getEventTop(LUNCH_BREAKS.startTime, startHour)
  const lunchHeight = getEventHeight(LUNCH_BREAKS.startTime, LUNCH_BREAKS.endTime)

  const handleCardDragStart = useCallback(
    (event: CalendarEvent, grabOffsetY: number) => {
      if (event.status === 'completed' || event.status === 'cancelled') return
      const duration = timeToMinutes(event.endTime) - timeToMinutes(event.startTime)
      const initialCol = Math.max(0, weekDays.findIndex((d) => formatDateKey(d) === event.date))
      setDragState({
        event,
        duration,
        grabOffsetY,
        currentCol: initialCol,
        currentTop: getEventTop(event.startTime, startHour),
        currentDate: event.date,
        startMin: timeToMinutes(event.startTime),
        endMin: timeToMinutes(event.endTime),
      })
    },
    [weekDays, startHour],
  )

  useEffect(() => {
    if (!dragState) return

    document.body.style.setProperty('cursor', 'grabbing')

    const handleMouseMove = (e: MouseEvent) => {
      if (!bodyRef.current || !gridRef.current) return
      const bodyRect = bodyRef.current.getBoundingClientRect()
      const gridRect = gridRef.current.getBoundingClientRect()

      const colWidth = (gridRect.width - 52) / weekDays.length
      const rawCol = Math.floor((e.clientX - gridRect.left - 52) / colWidth)
      const col = Math.max(0, Math.min(weekDays.length - 1, rawCol))

      const relY = e.clientY - bodyRect.top + bodyRef.current.scrollTop
      const rawTop = relY - dragState.grabOffsetY
      const halfH = HOUR_HEIGHT / 2
      const totalH = (endHour - startHour) * HOUR_HEIGHT
      const cardH = Math.max((dragState.duration / 60) * HOUR_HEIGHT, 24)
      const snappedTop = Math.round(rawTop / halfH) * halfH
      const clampedTop = Math.max(0, Math.min(totalH - cardH, snappedTop))

      const startMin = Math.round((clampedTop / HOUR_HEIGHT) * 60) + startHour * 60
      const endMin = Math.min(24 * 60 - 1, endHour * 60, startMin + dragState.duration)
      const currentDate = formatDateKey(weekDays[col])

      setDragState((prev) =>
        prev ? {...prev, currentCol: col, currentTop: clampedTop, currentDate, startMin, endMin} : null,
      )
    }

    const handleMouseUp = () => {
      if (dragState) {
        const changed =
          dragState.currentDate !== dragState.event.date ||
          dragState.startMin !== timeToMinutes(dragState.event.startTime)
        if (changed && onEventUpdate) {
          suppressClickRef.current = dragState.event.id
          onEventUpdate({
            ...dragState.event,
            date: dragState.currentDate,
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
      if (e.key === 'Escape') {
        setDragState(null)
        document.body.style.removeProperty('cursor')
      }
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
  }, [dragState, weekDays, onEventUpdate, startHour, endHour])

  const handleTrackMouseMove = (e: React.MouseEvent<HTMLDivElement>, colIdx: number) => {
    if (dragState) return
    const rect = e.currentTarget.getBoundingClientRect()
    const relY = e.clientY - rect.top
    const snapped = Math.round(relY / (HOUR_HEIGHT / 2)) * (HOUR_HEIGHT / 2)
    setHoverSlot({col: colIdx, top: snapped})
  }

  return (
    <div className={styles.root} data-task-range-week>
      <div className={styles.daysHeader}>
        <div className={styles.timeGutter} />
        {weekDays.map((day, i) => (
          <div key={i} className={styles.dayHead} data-task-range-date={formatDateKey(day)}>
            <span className={styles.dayName}>{dayShorts[i]}</span>
            <span className={`${styles.dayNum} ${isToday(day) ? styles.today : ''}`}>{day.getDate()}</span>
          </div>
        ))}
      </div>

      <div className={styles.taskRanges}>
        <TaskRanges now={now} dates={weekDates} tasks={tasks.filter(task => !isTimedTask(task))} issues={issues} items={rangeItems?.filter(item => !weekEventRangeIds.has(item.id))} onOpen={onTaskOpen} onSave={onTaskSave} onArchive={onTaskArchive} onContextMenu={onTaskContextMenu} />
      </div>

      <div className={styles.body} ref={bodyRef}>
        <div className={styles.grid} ref={gridRef} {...gridHandlers}>
          <div className={styles.timeCol}>
            {hours.map((h) => (
              <div key={h} className={styles.timeSlot}>
                <span className={styles.timeLabel}>{h}:00</span>
              </div>
            ))}
          </div>

          {days.map(({dateKey, dayEvents, layout}, colIdx) => {
            const isWeekend = colIdx >= 5
            const showNowLine = todayIndex !== -1 && colIdx === todayIndex
            const selected = selectionStyle(selection, dateKey, startHour)
            const showDragGhost = dragState?.currentCol === colIdx
            const ghostColors = showDragGhost ? (EVENT_COLORS[dragState!.event.color] ?? EVENT_COLORS.purple) : null
            const ghostH = dragState ? Math.max((dragState.duration / 60) * HOUR_HEIGHT, 24) : 0
            const tooltipBelow = dragState ? dragState.currentTop < 44 : false
            const dragDateLabel = showDragGhost
              ? new Date(dragState!.currentDate + 'T12:00').toLocaleDateString(intlLocale, {
                  weekday: 'short', day: 'numeric', month: 'short',
                })
              : ''

            return (
              <div
                key={colIdx}
                className={`${styles.dayTrack} ${isWeekend ? styles.weekend : ''} ${dragState ? styles.dragging : ''}`}
                data-task-time-date={dateKey}
                onClick={handleCellClick}
                onMouseMove={(e) => handleTrackMouseMove(e, colIdx)}
                onMouseLeave={() => { if (!dragState) setHoverSlot(null) }}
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
                {!selection && !dragState && hoverSlot?.col === colIdx && (
                  <div className={styles.hoverGhost} style={{top: hoverSlot.top}} />
                )}

                {showDragGhost && (
                  <div
                    className={styles.dragGhost}
                    style={{
                      top: dragState!.currentTop,
                      height: ghostH,
                      background: ghostColors!.bg,
                      borderColor: ghostColors!.border,
                    }}
                  >
                    <div className={`${styles.dragTooltip} ${tooltipBelow ? styles.dragTooltipBelow : ''}`}>
                      <span className={styles.dragTime}>
                        {minutesToTime(dragState!.startMin)} – {minutesToTime(dragState!.endMin)}
                      </span>
                      <span className={styles.dragDate}>{dragDateLabel}</span>
                    </div>
                  </div>
                )}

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
                    onOpen={id => onTaskOpen?.(id)}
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
                    onDragStart={handleCardDragStart}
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
            )
          })}
          <div className={styles.weekRanges}>
            {weekEvents.map(event => (
              <TimedEventRangeCard key={event.id} event={event} week={weekDates} now={now} gridHours={gridHours} onEventContextMenu={onEventContextMenu} onOpen={onEventClick} onSave={onEventUpdate} />
            ))}
            {weekTasks.map(task => (
              <TimedTaskCard key={task.id} task={task} date={task.dueDate} week={weekDates} now={now} gridHours={gridHours}
                onOpen={id => onTaskOpen?.(id)} onSave={onTaskSave}
                onArchive={onTaskArchive} onContextMenu={onTaskContextMenu} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
