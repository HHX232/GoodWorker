import { prisma } from '@/shared/prisma/prisma'
import { NextRequest, NextResponse } from 'next/server'
import {lockTeacherCalendar, retainEventStudentPayments} from '@/shared/server/calendarPayment'
import type {Prisma} from '@prisma/client'
import { auth } from '../../../../auth'
import { eventStudentIds, isBillableEvent, isEventPaidForStudent, type BillableCalendarEvent } from '@/shared/helpers/calendar/eventBilling'

async function resolveTeacherId(req: NextRequest, sessionId: string, sessionRole: string): Promise<string | null> {
  const tid = req.nextUrl.searchParams.get('teacherId') ?? sessionId
  if (sessionRole !== 'ADMIN' && tid !== sessionId) return null
  return tid
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}

function toLocalDate(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function toLocalTime(d: Date) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id, role } = session.user as { id: string; role: string }
  if (role !== 'TEACHER' && role !== 'ADMIN') return NextResponse.json({ events: [], tasks: [] })

  const teacherId = await resolveTeacherId(req, id, role)
  if (!teacherId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const [teacher, conferences, categoryLinks, reminderSettings] = await Promise.all([
    prisma.teacher.findUnique({ where: { id: teacherId }, select: { calendar: true } }),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (prisma.conference.findMany as any)({
      where: {
        teacherId,
        status: 'SCHEDULED',
        scheduledAt: { not: null },
      },
      select: {
        id: true,
        title: true,
        scheduledAt: true,
        description: true,
        durationMinutes: true,
        serviceId: true,
        service: { select: { title: true, price: true, duration: true, currency: true } },
        participants: {
          where: { studentId: { not: null } },
          select: { student: { select: { id: true, name: true } } },
          take: 1,
        },
      },
    }),
    prisma.teacherCategory.findMany({ where: { teacherId }, select: { categoryId: true } }),
    prisma.paymentReminderSetting.findMany({ where: { teacherId }, select: { studentId: true, everyNLessons: true } }),
  ])

  const calendarData = teacher?.calendar as { events?: unknown[]; tasks?: unknown[] } | null
  const storedEvents: unknown[] = calendarData?.events ?? []

  // build a set of conference IDs already present in the stored blob (if teacher added them manually)
  const storedIds = new Set(
    (storedEvents as Array<{ id?: string }>).map(e => e.id).filter(Boolean)
  )

  type ConferenceRow = {
    id: string; title: string; scheduledAt: Date | null; description: string | null
    durationMinutes?: number | null; serviceId?: string | null
    service?: { title: string; price: number; duration: number; currency: string } | null
    participants: { student: { id: string; name: string } | null }[]
  }

  const conferenceEvents = (conferences as ConferenceRow[])
    .filter(c => c.scheduledAt && !storedIds.has(c.id))
    .map(c => {
      const start = c.scheduledAt!
      const durMins = c.durationMinutes ?? (parseInt(c.description ?? '60', 10) || 60)
      const end = new Date(start.getTime() + durMins * 60 * 1000)
      const student = c.participants[0]?.student ?? null
      return {
        id: c.id,
        title: c.title,
        date: toLocalDate(start),
        startTime: toLocalTime(start),
        endTime: toLocalTime(end),
        color: 'purple' as const,
        studentId: student?.id,
        studentName: student?.name,
        status: 'scheduled' as const,
        durationMinutes: durMins,
        ...(c.serviceId ? {
          serviceId: c.serviceId,
          serviceTitle: c.service?.title,
          servicePrice: c.service?.price,
          serviceCurrency: c.service?.currency,
          serviceDurationMinutes: c.service?.duration,
        } : {}),
      }
    })

  const allEvents = [...storedEvents, ...conferenceEvents] as BillableCalendarEvent[]

  // Payment badge shows only on "checkpoint" lessons — the 1st, 2nd, 3rd... Nth
  // still-unpaid lesson for that student (oldest first), per the teacher's
  // "remind every N lessons" setting — not on every unpaid lesson (a student
  // with 8 unpaid lessons and N=4 gets exactly 2 badges, not 8). Recomputed
  // fresh from "currently still unpaid" each request, so marking one paid
  // shifts the checkpoint to what's now the Nth unpaid lesson.
  const paymentDueEventIds = new Set(allEvents.filter(e => {
    const ids = eventStudentIds(e)
    return ids.length > 1 && isBillableEvent(e) && ids.some(id => !isEventPaidForStudent(e, id))
  }).map(e => e.id))
  for (const setting of reminderSettings) {
    if (setting.everyNLessons <= 0) continue
    const unpaidForStudent = allEvents
      .filter(e => isBillableEvent(e) && eventStudentIds(e).includes(setting.studentId) && !isEventPaidForStudent(e, setting.studentId))
      .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))
    for (let i = 0; i < unpaidForStudent.length; i++) {
      if ((i + 1) % setting.everyNLessons === 0) paymentDueEventIds.add(unpaidForStudent[i].id)
    }
  }

  return NextResponse.json({
    events: allEvents,
    tasks: calendarData?.tasks ?? [],
    categoryIds: categoryLinks.map(l => l.categoryId),
    paymentDueEventIds: [...paymentDueEventIds],
  })
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id, role } = session.user as { id: string; role: string }
  if (role !== 'TEACHER' && role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const teacherId = await resolveTeacherId(req, id, role)
  if (!teacherId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const {events, tasks} = await req.json()
  if (!Array.isArray(events) || !Array.isArray(tasks) || events.some(event =>
    !event || typeof event.id !== 'string' || (event.studentIds !== undefined && !Array.isArray(event.studentIds)))) {
    return NextResponse.json({error: 'Invalid calendar'}, {status: 400})
  }

  const groupedEvents: BillableCalendarEvent[] = events.filter(event => Array.isArray(event.studentIds))
  const participantIds = [...new Set(groupedEvents.flatMap(eventStudentIds))]
  const links = participantIds.length ? await prisma.teacherStudent.findMany({
    where: {teacherId, studentId: {in: participantIds}},
    select: {student: {select: {id: true, name: true}}},
  }) : []
  const names = new Map(links.map(({student}) => [student.id, student.name]))
  const savedCalendar = await prisma.$transaction(async tx => {
    const saved = await lockTeacherCalendar(tx, teacherId)
    const previousById = new Map(saved.events?.map(event => [event.id, event]))
    if (groupedEvents.some(event => eventStudentIds(event).some(id =>
      !names.has(id) && !eventStudentIds(previousById.get(event.id) ?? {}).includes(id),
    ))) return false
    const nextEvents = (events as BillableCalendarEvent[]).map(event => {
      if (!Array.isArray(event.studentIds)) return retainEventStudentPayments(event, previousById.get(event.id))
      const ids = eventStudentIds(event)
      const previous = previousById.get(event.id)
      const previousIds = eventStudentIds(previous ?? {})
      const studentNames = ids.map(id => names.get(id) ?? previous?.studentNames?.[previousIds.indexOf(id)] ?? '')
      return retainEventStudentPayments({...event, studentIds: ids, studentNames,
        studentId: ids[0], studentName: studentNames[0]}, previousById.get(event.id))
    })
    await tx.teacher.update({
      where: {id: teacherId},
      data: {calendar: JSON.parse(JSON.stringify({events: nextEvents, tasks})) as Prisma.InputJsonValue},
    })
    return true
  })
  if (!savedCalendar) return NextResponse.json({error: 'Student is not linked to this teacher'}, {status: 403})
  return NextResponse.json({ok: true})
}
