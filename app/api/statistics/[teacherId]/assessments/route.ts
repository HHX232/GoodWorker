import {NextResponse} from 'next/server'
import {auth} from '../../../../../auth'
import {prisma} from '@/shared/prisma/prisma'
import {videoStats} from '@/shared/lib/videoRoom/getTeacherCallStats'
import {LESSON_MS} from '@/shared/lib/videoRoom/attendance'

export async function GET(_request: Request, {params}: {params: Promise<{teacherId: string}>}) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({error: 'Unauthorized'}, {status: 401})
  const {teacherId} = await params
  const {role, id} = session.user
  if (role !== 'ADMIN' && !(role === 'TEACHER' && teacherId === id)) {
    return NextResponse.json({error: 'Forbidden'}, {status: 403})
  }

  // Scope both sides: linked students, and only this teacher's own assessed tests.
  const tests = {test: {teacherId}, finishedAt: {not: null}, percent: {gte: 0, lte: 100}}
  const [students, homework, {lessons}] = await Promise.all([
    prisma.student.findMany({
      where: {teachers: {some: {teacherId}}},
      orderBy: [{name: 'asc'}, {id: 'asc'}],
      select: {
        id: true,
        name: true,
        avatarUrl: true,
        nameTransliterated: true,
        schoolGrade: true,
        courseNumber: true,
        testAttempts: {
          where: tests,
          orderBy: [{finishedAt: 'desc'}, {id: 'desc'}],
          take: 12,
          select: {finishedAt: true, percent: true, test: {select: {title: true}}}
        }
      }
    }),
    prisma.homeworkAssignment.groupBy({
      by: ['studentId', 'status'],
      where: {homework: {teacherId}, student: {teachers: {some: {teacherId}}}},
      _count: {_all: true}
    }),
    videoStats(teacherId)
  ])

  const rows = new Map(
    students.map(({testAttempts, ...student}) => [
      student.id,
      {
        ...student,
        attempts: testAttempts.map((a) => ({
          date: a.finishedAt!.toISOString(),
          title: a.test.title,
          percent: Math.round(a.percent!)
        })),
        submitted: 0,
        assigned: 0,
        lessons: 0,
        sharedMs: 0
      }
    ])
  )
  for (const {studentId, status, _count} of homework) {
    const row = rows.get(studentId)
    if (!row) continue
    row.assigned += _count._all
    if (status === 'SUBMITTED' || status === 'REVIEWED') row.submitted += _count._all
  }
  for (const {participants} of lessons) {
    for (const person of participants) {
      // A group lesson can have many shorter individual attendance intervals.
      if (person.userRole !== 'STUDENT' || person.sharedMs < LESSON_MS) continue
      const row = rows.get(person.userId)
      if (!row) continue
      row.lessons++
      row.sharedMs += person.sharedMs
    }
  }
  return NextResponse.json([...rows.values()], {headers: {'Cache-Control': 'private, no-store'}})
}
