'use client'

import {getEventHeight, getEventTop, type CalendarGridHours} from '@/shared/helpers/calendar/calendar.helpers'
import {getCalendarEventPalette} from '@/shared/helpers/calendar/calendarEventPalette'
import {isLongCalendarBlock} from '@/shared/helpers/calendar/calendarElapsed'
import {CalendarElapsed} from '../CalendarElapsed/CalendarElapsed'
import {CalendarBlockDetails, getCalendarParticipants} from './CalendarBlockDetails'
import {CalendarEvent} from '@/shared/types/Calendar/calendar.types'
import {useTranslations} from 'next-intl'
import {useRef, useState, type CSSProperties} from 'react'
import styles from './CalendarEventCard.module.scss'

interface CalendarEventCardProps {
  event: CalendarEvent
  onClick: (event: CalendarEvent) => void
  onContextMenu?: (event: React.MouseEvent, item: CalendarEvent) => void
  /** Column index within an overlap group (0 = leftmost). Default 0. */
  col?: number
  /** Total columns in the overlap group. Default 1. */
  cols?: number
  onDragStart?: (event: CalendarEvent, grabOffsetY: number) => void
  isDragging?: boolean
  suppressClickRef?: React.MutableRefObject<string | null>
  /** True only on this student's "checkpoint" lesson per their reminder cadence — see GET /api/teacher/calendar. */
  paymentDue?: boolean
  date?: string
  now?: Date
  gridHours?: CalendarGridHours
}

const OVERLAP_OFFSET_PX = 10   // horizontal shift per column
const OVERLAP_WIDTH_SHRINK = 14 // px to shrink width per additional column

export function CalendarEventCard({
  event, onClick, onContextMenu, col = 0, cols = 1, onDragStart, isDragging, suppressClickRef, paymentDue = false, date = event.date, now = new Date(), gridHours,
}: CalendarEventCardProps) {
  const t = useTranslations('calendar.eventModal')
  const [hovered, setHovered] = useState(false)
  const draggable = !!onDragStart && !isDragging && event.status !== 'completed' && event.status !== 'cancelled'
  const colors = getCalendarEventPalette(event)
  const top = getEventTop(event.startTime, gridHours?.startHour)
  const height = Math.max(getEventHeight(event.startTime, event.endTime), 24)
  const participants = getCalendarParticipants(event)
  const isLong = isLongCalendarBlock(event)
  const isRange = !!event.endDate && event.endDate > event.date
  const showElapsed = isLong || isRange
  const showDetails = isLong || (isRange && height >= 74)
  const title = [event.title, `${event.startTime}–${event.endTime}`, ...participants, event.subject, event.description].filter(Boolean).join(' · ')
  const mouseDownPosRef = useRef<{x: number; y: number} | null>(null)

  const isOverlapping = cols > 1

  const leftOffset  = isOverlapping ? `calc(3px + ${col * OVERLAP_OFFSET_PX}px)` : '3px'
  const rightOffset = isOverlapping ? `calc(3px + ${(cols - 1 - col) * OVERLAP_WIDTH_SHRINK}px)` : '3px'
  const zIndex      = isDragging ? 1 : hovered ? 20 : isOverlapping ? 2 + col : 2

  return (
    <div
      data-event='true'
      data-event-status={event.status ?? 'scheduled'}
      data-calendar-progress={showElapsed ? '' : undefined}
      title={title}
      className={styles.card}
      style={{
        top: `${top}px`,
        height: `${height}px`,
        background: showElapsed ? 'transparent' : colors.bg,
        '--calendar-progress-color': colors.border,
        '--calendar-label-color': colors.bg,
        color: colors.title,
        borderColor: colors.border,
        left: leftOffset,
        right: rightOffset,
        zIndex,
        opacity: isDragging ? 0.25 : 1,
        cursor: draggable ? 'grab' : 'pointer',
        boxShadow: hovered && !isDragging ? `0 2px 8px rgba(0,0,0,0.15)` : isOverlapping ? `0 1px 4px rgba(0,0,0,0.08)` : undefined,
        transition: 'box-shadow 0.15s, opacity 0.1s',
      } as CSSProperties}
      onContextMenu={mouseEvent => onContextMenu?.(mouseEvent, event)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onMouseDown={(e) => {
        if (e.button !== 0 || !draggable || !onDragStart) return
        e.stopPropagation()
        mouseDownPosRef.current = {x: e.clientX, y: e.clientY}
        const grabOffsetY = e.clientY - e.currentTarget.getBoundingClientRect().top
        onDragStart(event, grabOffsetY)
      }}
      onClick={(e) => {
        e.stopPropagation()
        if (suppressClickRef?.current === event.id) return
        const pos = mouseDownPosRef.current
        if (pos && (Math.abs(e.clientX - pos.x) > 5 || Math.abs(e.clientY - pos.y) > 5)) return
        onClick(event)
      }}
    >
      {showElapsed && <CalendarElapsed dates={[date]} now={now} timing={event} />}
      <div className={styles.colorBar} style={{background: colors.border}} />
      <div className={styles.content}>
        <div className={styles.title} style={{color: colors.title}}>
          {event.title}
        </div>
        <div className={styles.time} style={{color: colors.time}}>
          {event.startTime} — {event.endTime}
        </div>
        <CalendarBlockDetails participants={participants}
          subject={showDetails ? event.subject : undefined}
          description={showDetails ? event.description : undefined} />
      </div>
      {event.fromTeacher && (
        <div className={styles.crownBadge}>
          <svg width='9' height='9' viewBox='0 0 20 16' fill='currentColor'>
            <path d='M10 0L13 6L20 3L17 12H3L0 3L7 6L10 0Z' />
            <rect x='3' y='13' width='14' height='3' rx='1' />
          </svg>
        </div>
      )}
      {event.warning && (
        <div className={styles.warningBadge}>!</div>
      )}
      {paymentDue && (
        <div className={styles.paymentBadge} title={t('paymentDueBadge')}>
          <svg width='9' height='9' viewBox='0 0 24 24' fill='none' stroke='#fff' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'>
            <path d='M12 3c-3 3-8 3.5-8 3.5s-.5 8 8 14.5c8.5-6.5 8-14.5 8-14.5S15 6 12 3z' />
            <path d='M12 9v6M9.5 11.5h5' />
          </svg>
        </div>
      )}
      {event.status === 'completed' && (
        <div className={styles.statusDot} style={{background: '#22c55e'}} />
      )}
      {event.status === 'cancelled' && (
        <div className={styles.statusDot} style={{background: '#ef4444'}} />
      )}
    </div>
  )
}
