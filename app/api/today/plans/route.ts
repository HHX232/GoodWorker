import {listedTeacher} from '@/shared/lib/listedTeacher'
import { prisma } from '@/shared/prisma/prisma'
import { getChatSessionUser } from '@/shared/lib/chat/access'
import type { StudentPlanLesson } from '@/shared/lib/today/todayModel'
import type { CalendarEvent } from '@/shared/types/Calendar/calendar.types'
import { NextRequest, NextResponse } from 'next/server'

// GET /api/today/plans?date=YYYY-MM-DD — ученику: его репетиторы (TeacherStudent) и его уроки
// из их календарей (блоб Teacher.calendar) с этой даты вперёд, вместе с планом урока.
// Отдаём только события со studentId === я — чужие уроки репетитора ученик не видит.
export async function GET(req: NextRequest) {
  const user = await getChatSessionUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (user.role !== 'STUDENT') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const date = req.nextUrl.searchParams.get('date') ?? ''
  const parsed = new Date(`${date}T00:00:00Z`)
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && !isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date)
  if (!valid) return NextResponse.json({ error: 'BAD_DATE' }, { status: 400 })

  const links = await prisma.teacherStudent.findMany({
    where: { studentId: user.id, teacher: listedTeacher },
    select: { teacher: { select: { id: true, name: true, avatarUrl: true, calendar: true } } },
  })

  const lessons: StudentPlanLesson[] = []
  for (const { teacher } of links) {
    const events = ((teacher.calendar as { events?: CalendarEvent[] } | null)?.events ?? [])
    for (const e of events) {
      if (e?.studentId !== user.id || typeof e.date !== 'string' || e.date < date) continue
      lessons.push({
        id: e.id, teacherId: teacher.id, title: e.title, date: e.date,
        startTime: e.startTime, endTime: e.endTime, status: e.status, lessonPlan: e.lessonPlan ?? null,
      })
    }
  }
  lessons.sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime))

  return NextResponse.json({
    teachers: links.map(({ teacher: t }) => ({ id: t.id, name: t.name, avatarUrl: t.avatarUrl ?? null })),
    lessons,
  })
}
