// Shared "is this calendar event a billable lesson, and how much" logic — used
// server-side by every place that needs to know which lessons are unpaid:
// GET /api/teacher/calendar (badge), /api/teacher/payment-reminder/summary,
// and /api/statistics/[teacherId] (receipts widget).
//
// A "calendar event" here can come from three places that all end up in the
// same events array: manually created/edited/repeated bookings saved via
// POST /api/teacher/calendar, events auto-added when a public ServiceBooking
// gets confirmed (id starts with "booking-"), and Conference rows merged in
// read-only. Booking-confirmed events are skipped here — their payment status
// is tracked on the ServiceBooking row itself, not on the synthetic event, so
// counting both would double the same lesson.

export interface BillableCalendarEvent {
  id: string
  studentId?: string
  studentName?: string
  studentIds?: string[]
  studentNames?: string[]
  noteType?: 'event' | 'note'
  status?: 'scheduled' | 'completed' | 'cancelled'
  serviceId?: string
  serviceTitle?: string
  servicePrice?: number
  serviceCurrency?: string
  serviceDurationMinutes?: number
  durationMinutes?: number
  startTime: string
  endTime: string
  date: string
  endDate?: string
  paid?: boolean
  paidStudentIds?: string[]
}

export function eventStudentIds(event: Pick<BillableCalendarEvent, 'studentId' | 'studentIds'>): string[] {
  return Array.isArray(event.studentIds)
    ? [...new Set(event.studentIds.filter(id => typeof id === 'string' && id.length > 0))]
    : event.studentId ? [event.studentId] : []
}

export function isEventPaidForStudent(event: BillableCalendarEvent, studentId: string): boolean {
  return Array.isArray(event.paidStudentIds)
    ? event.paidStudentIds.includes(studentId)
    : !!event.paid && event.studentId === studentId
}

export function withEventStudentPayment<T extends BillableCalendarEvent>(event: T, studentId: string, paid: boolean): T {
  const paidStudentIds = eventStudentIds(event).filter(id => id === studentId ? paid : isEventPaidForStudent(event, id))
  return {...event, paidStudentIds, paid: paidStudentIds.length === eventStudentIds(event).length}
}

function timeToMins(t: string): number {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + (m || 0)
}

export function isBookingConfirmedEvent(id: string): boolean {
  return id.startsWith('booking-')
}

export function isBillableEvent(e: BillableCalendarEvent): boolean {
  return (
    !!e.serviceId &&
    !!e.servicePrice &&
    !!e.serviceDurationMinutes &&
    eventStudentIds(e).length > 0 &&
    e.status !== 'cancelled' &&
    e.noteType !== 'note' &&
    !isBookingConfirmedEvent(e.id)
  )
}

export function eventAmount(e: BillableCalendarEvent): number | null {
  if (!e.servicePrice || !e.serviceDurationMinutes) return null
  const windowMinutes = timeToMins(e.endTime) - timeToMins(e.startTime)
  const elapsedDays = e.endDate ? (Date.parse(e.endDate) - Date.parse(e.date)) / 86_400_000 : 0
  const extraDays = Number.isFinite(elapsedDays) ? Math.max(0, elapsedDays) : 0
  const scheduledMinutes = windowMinutes > 0
    ? (extraDays + 1) * windowMinutes
    : extraDays * 24 * 60 + windowMinutes
  const meetingMins = e.durationMinutes ?? scheduledMinutes
  if (!Number.isFinite(meetingMins) || meetingMins <= 0) return null
  return Math.round((e.servicePrice * meetingMins) / e.serviceDurationMinutes)
}
