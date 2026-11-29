'use client'
import {calendarDateFromTimestamp, getLocaleDayShorts, formatDateKey, getEventsForDay, isToday} from '@/shared/helpers/calendar/calendar.helpers'
import {CalendarEvent, CalendarTask} from '@/shared/types/Calendar/calendar.types'
import {getCalendarEventPalette} from '@/shared/helpers/calendar/calendarEventPalette'
import {isLongCalendarBlock} from '@/shared/helpers/calendar/calendarElapsed'
import {CalendarElapsed, useCalendarClock} from '@/shared/ui/Calendar/CalendarElapsed/CalendarElapsed'
import {useLocale} from 'next-intl'
import {useMemo, type CSSProperties, type MouseEvent} from 'react'
import {TaskRanges, type LinearCalendarIssue, type CalendarRangeItem, type HomeworkCalItem} from './TaskRanges'
import styles from './MonthCalendar.module.scss'

/** A submission-dropbox deadline (tutor-files idea 2). `title` already carries
 * any "3/5 сдали" summary the caller wants to show — this component doesn't
 * know about submission counts, just renders what it's given. */
interface FileDeadlineCalItem {
  id: string
  title: string
  dueAt: string
}

interface MonthCalendarProps {
  currentDate: Date
  events: CalendarEvent[]
  tasks?: CalendarTask[]
  issues?: LinearCalendarIssue[]
  rangeItems?: CalendarRangeItem[]
  onTaskContextMenu?: (event: MouseEvent, task: CalendarTask) => void
  onTaskOpen?: (id: string) => void
  onTaskArchive?: (id: string) => void
  onTaskSave?: (task: CalendarTask) => void
  homeworks?: HomeworkCalItem[]
  fileDeadlines?: FileDeadlineCalItem[]
  onEventClick: (event: CalendarEvent) => void
  onEventContextMenu?: (event: MouseEvent, item: CalendarEvent) => void
  onDayClick: (date: string) => void
  onTaskToggle?: (id: string) => void
  onDeadlineClick?: (item: FileDeadlineCalItem) => void
}

export function MonthCalendar({
  currentDate,
  events,
  tasks = [],
  issues,
  rangeItems,
  onTaskContextMenu,
  onTaskOpen,
  onTaskArchive,
  onTaskSave,
  homeworks = [],
  fileDeadlines = [],
  onEventClick,
  onEventContextMenu,
  onDayClick,
  onTaskToggle,
  onDeadlineClick,
}: MonthCalendarProps) {
  const locale = useLocale()
  const now = useCalendarClock()
  const dayShorts = useMemo(() => getLocaleDayShorts(locale), [locale])
  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()

  const firstDay = new Date(year, month, 1)
  const startOffset = (firstDay.getDay() + 6) % 7
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const cells = Array.from({length: 42}, (_, i) => {
    const dayNum = i - startOffset + 1
    if (dayNum < 1 || dayNum > daysInMonth) return null
    return new Date(year, month, dayNum)
  })

  const rangeItemIds = new Set(rangeItems?.map(item => item.id))

  return (
    <div className={styles.monthGrid}>
      {dayShorts.map((d) => (
        <div key={d} className={styles.monthDayName}>
          {d}
        </div>
      ))}
      {Array.from({length: 6}, (_, week) => {
        const days = cells.slice(week * 7, week * 7 + 7)
        if (!days.some(Boolean)) return null
        return (
          <div key={week} className={styles.monthWeek} data-task-range-week>
            <div className={styles.monthCells}>
              {days.map((day, i) => {
                if (!day) return <div key={i} className={styles.monthCell} />

                const dateKey = formatDateKey(day)
                const dayEvents = getEventsForDay(events, dateKey).filter(event => !rangeItemIds.has(`event:${event.id}`))
                const dayTasks = tasks.filter((t) => t.dueDate?.slice(0, 10) === dateKey && (!t.startDate || t.startDate > dateKey))
                const dayHw = homeworks.filter(h =>
                  !rangeItemIds.has(`hw:${h.id}`) && calendarDateFromTimestamp(h.dueAt ?? h.sendAt) === dateKey,
                )
                const dayDeadlines = fileDeadlines.filter(d => d.dueAt.slice(0, 10) === dateKey)

                const isWeekend = day.getDay() === 0 || day.getDay() === 6

                return (
                  <div
                    key={i}
                    data-task-range-date={dateKey}
                    className={`${styles.monthCell} ${isToday(day) ? styles.monthToday : ''}`}
                    onClick={() => onDayClick(dateKey)}
                  >
                    <span className={`${styles.monthNum} ${isWeekend ? styles.weekend : ''}`}>{day.getDate()}</span>

                    {dayEvents.slice(0, 2).map((e) => {
                      const palette = getCalendarEventPalette(e)
                      const showElapsed = isLongCalendarBlock(e)
                      return (
                        <div
                          key={e.id}
                          className={styles.monthEvent}
                          data-event-status={e.status ?? 'scheduled'}
                          data-calendar-progress={showElapsed ? '' : undefined}
                          style={{
                            background: showElapsed ? 'transparent' : palette.bg,
                            color: palette.title,
                            borderColor: palette.border,
                            '--calendar-progress-color': palette.border,
                            '--calendar-label-color': palette.bg,
                          } as CSSProperties}
                          onContextMenu={event => onEventContextMenu?.(event, e)}
                          onClick={(ev) => {
                            ev.stopPropagation()
                            onEventClick(e)
                          }}
                        >
                          {showElapsed && <CalendarElapsed dates={[dateKey]} now={now} timing={e} />}
                          {e.fromTeacher && (
                            <svg width='8' height='8' viewBox='0 0 20 16' fill='rgba(255,210,60,0.95)' style={{flexShrink: 0}}>
                              <path d='M10 0L13 6L20 3L17 12H3L0 3L7 6L10 0Z' />
                              <rect x='3' y='13' width='14' height='3' rx='1' />
                            </svg>
                          )}
                          {e.warning && (
                            <span style={{
                              width: 12, height: 12, borderRadius: '50%', background: '#F59E0B',
                              color: '#fff', fontSize: 8, fontWeight: 800, display: 'inline-flex',
                              alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginRight: 1,
                            }}>!</span>
                          )}
                          <span className={styles.monthEventTitle}>{e.title}</span>
                        </div>
                      )
                    })}

                    {dayTasks.slice(0, 2).map((t) => (
                      <div
                        key={t.id}
                        onContextMenu={event => onTaskContextMenu?.(event, t)}
                        data-calendar-progress={t.startTime && t.endTime && isLongCalendarBlock({startTime: t.startTime, endTime: t.endTime}) ? '' : undefined}
                        className={`${styles.monthTask} ${t.completed ? styles.monthTaskDone : ''}`}
                        onClick={(ev) => ev.stopPropagation()}
                      >
                        {t.startTime && t.endTime && isLongCalendarBlock({startTime: t.startTime, endTime: t.endTime}) && (
                          <CalendarElapsed dates={[dateKey]} now={now} timing={{startTime: t.startTime, endTime: t.endTime}} />
                        )}
                        <button
                          className={styles.monthTaskCheck}
                          onClick={(ev) => {
                            ev.stopPropagation()
                            onTaskToggle?.(t.id)
                          }}
                          aria-label='done'
                        >
                          {t.completed && (
                            <svg width='8' height='8' viewBox='0 0 10 10' fill='none'>
                              <path d='M1.5 5L4 7.5L8.5 2.5' stroke='#fff' strokeWidth='1.5' strokeLinecap='round' />
                            </svg>
                          )}
                        </button>
                        <button type="button" className={styles.monthTaskTitle} onClick={() => onTaskOpen?.(t.id)}>{t.title}</button>
                      </div>
                    ))}

                    {dayHw.slice(0, 2).map(hw => (
                      <a
                        key={hw.id}
                        href={hw.href ?? `/homework/results/${hw.id}`}
                        className={styles.monthHw}
                        onClick={ev => ev.stopPropagation()}
                      >
                        <span className={styles.monthHwDot} />
                        {hw.title}
                      </a>
                    ))}

                    {dayDeadlines.slice(0, 2).map(d => (
                      <div
                        key={d.id}
                        className={styles.monthDeadline}
                        onClick={ev => { ev.stopPropagation(); onDeadlineClick?.(d) }}
                      >
                        <span className={styles.monthDeadlineDot} />
                        {d.title}
                      </div>
                    ))}

                    {dayEvents.length + dayTasks.length + dayHw.length + dayDeadlines.length > 4 && (
                      <span className={styles.monthMore}>+{dayEvents.length + dayTasks.length + dayHw.length + dayDeadlines.length - 4}</span>
                    )}
                  </div>
                )
              })}
            </div>
            <TaskRanges now={now} dates={days.map(day => day ? formatDateKey(day) : '')} tasks={tasks} issues={issues} items={rangeItems} onContextMenu={onTaskContextMenu}
              onOpen={onTaskOpen} onArchive={onTaskArchive} onSave={onTaskSave} />
          </div>
        )
      })}
    </div>
  )
}
