import type { Prisma } from '@prisma/client'
import {eventStudentIds, isEventPaidForStudent, type BillableCalendarEvent} from '@/shared/helpers/calendar/eventBilling'
import type {CalendarBlob} from './calendarEvents'

export async function lockTeacherCalendar(tx: Prisma.TransactionClient, teacherId: string): Promise<CalendarBlob> {
  const [row] = await tx.$queryRaw<{calendar: CalendarBlob | null}[]>`
    SELECT "calendar" FROM "Teacher" WHERE "id" = ${teacherId} FOR UPDATE
  `
  return row?.calendar ?? {}
}

export function retainEventStudentPayments(event: BillableCalendarEvent, stored?: BillableCalendarEvent) {
  if (!stored && !Array.isArray(event.studentIds)) return event
  if (!Array.isArray(event.studentIds) && !Array.isArray(stored?.paidStudentIds)) {
    return stored ? {...event, paid: stored.studentId === event.studentId && !!stored.paid} : event
  }
  const students = eventStudentIds(event)
  const paidStudentIds = stored ? students.filter(id => isEventPaidForStudent(stored, id)) : []
  return {...event, paidStudentIds, paid: students.length > 0 && paidStudentIds.length === students.length}
}
