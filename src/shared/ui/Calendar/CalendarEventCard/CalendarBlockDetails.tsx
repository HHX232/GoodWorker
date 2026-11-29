import type {CalendarEvent} from '@/shared/types/Calendar/calendar.types'
import styles from './CalendarEventCard.module.scss'

export function getCalendarParticipants(event: CalendarEvent) {
  const students = event.studentNames?.length ? event.studentNames : [event.studentName]
  return [...new Set([...students, event.teacherName].filter((name): name is string => !!name))]
}

export function CalendarBlockDetails({
  participants = [], subject, description,
}: {
  participants?: string[]
  subject?: string
  description?: string
}) {
  if (!participants.length && !subject && !description) return null
  return (
    <div className={styles.details}>
      {participants.length > 0 && <div className={styles.student}>{participants.join(', ')}</div>}
      {subject && <div className={styles.student}>{subject}</div>}
      {description && <div className={styles.description}>{description}</div>}
    </div>
  )
}
