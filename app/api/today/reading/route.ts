import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/shared/prisma/prisma'
import { getFilesSessionUser } from '@/shared/lib/tutorFiles/access'
import { bookTitleOf, defaultSpineColor, loadBooksFor } from '@/shared/lib/tutorFiles/books'
import {
  DEFAULT_DAILY_PAGES, dayKeyAt, pagesOn, readingDays, streakOf, shiftKey,
  type ReadRow, type ReadingSummary, type TeacherReadingStudent,
} from '@/shared/lib/today/readingModel'

const DAY_MS = 86_400_000
// ponytail: серия считается по последним 120 дням чтения — дольше не тянем строки; длиннее серии упрутся в окно
const WINDOW_DAYS = 120
/** «Читаю сейчас» — книга, к которой возвращались за последние 2 недели. */
const RECENT_DAYS = 14

// GET /api/today/reading?tz=<getTimezoneOffset()> — чтение для страницы «Сегодня».
// Ученик: серия, неделя, книги «читаю сейчас» со страницами за день и своей целью.
// Репетитор: кто из его учеников читал и сколько, по его книгам. → ReadingSummary
export async function GET(req: NextRequest) {
  try {
    const user = await getFilesSessionUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const tz = Number(req.nextUrl.searchParams.get('tz'))
    if (!Number.isInteger(tz) || Math.abs(tz) > 14 * 60) return NextResponse.json({ error: 'BAD_TZ' }, { status: 400 })

    const now = new Date()
    const today = dayKeyAt(now, tz)
    const since = new Date(now.getTime() - WINDOW_DAYS * DAY_MS)
    const recentKey = shiftKey(today, -RECENT_DAYS)
    if (user.role === 'STUDENT') {
      const books = await loadBooksFor(user) // видимость ученику — только через loadStudentVisibility
      const coverOf = (b: (typeof books)[number]) => ({ url: b.cover.url, spineColor: b.cover.spineColor })
      const [rows, goals] = await Promise.all([
        prisma.tutorBookRead.findMany({
          where: { studentId: user.id, lastReadAt: { gte: since } },
          select: { fileId: true, page: true, firstReadAt: true, lastReadAt: true },
        }),
        prisma.todayReadingGoal.findMany({ where: { studentId: user.id }, select: { fileId: true, pagesPerDay: true } }),
      ])
      const goalOf = new Map(goals.map(g => [g.fileId, g.pagesPerDay]))
      const current = books
        .filter(b => b.progress && dayKeyAt(new Date(b.progress.updatedAt), tz) >= recentKey)
        .sort((a, b) => b.progress!.updatedAt.localeCompare(a.progress!.updatedAt))
        .slice(0, 3)
      const summary: ReadingSummary = {
        role: 'student',
        streak: streakOf(readingDays(rows, tz), today),
        books: current.map(b => ({
          id: b.id,
          title: b.title,
          cover: coverOf(b),
          pageCount: b.pageCount,
          lastPage: b.progress!.lastPage,
          pagesToday: pagesOn(rows.filter(r => r.fileId === b.id), today, tz),
          goal: goalOf.get(b.id) ?? DEFAULT_DAILY_PAGES,
        })),
      }
      return NextResponse.json(summary)
    }

    // репетитор: только его книги (без грантов и открытий — тут нужны лишь название и обложка) и только ученики, читавшие их
    const books = (await prisma.tutorFile.findMany({
      where: { teacherId: user.id, isBook: true },
      select: { id: true, name: true, bookTitle: true, coverUrl: true, spineColor: true },
    })).map(f => {
      const title = bookTitleOf(f)
      return { id: f.id, title, cover: { url: f.coverUrl, spineColor: f.spineColor ?? defaultSpineColor(title) } }
    })
    const ids = books.map(b => b.id)
    const [rows, goals] = await Promise.all([
      ids.length
        ? prisma.tutorBookRead.findMany({
            where: { fileId: { in: ids }, lastReadAt: { gte: since } },
            select: { studentId: true, fileId: true, page: true, firstReadAt: true, lastReadAt: true },
          })
        : [],
      ids.length ? prisma.todayReadingGoal.findMany({ where: { fileId: { in: ids } } }) : [],
    ])
    const goalOf = new Map(goals.map(g => [`${g.fileId}:${g.studentId}`, g.pagesPerDay]))
    const byStudent = new Map<string, (ReadRow & { studentId: string })[]>()
    for (const r of rows) byStudent.set(r.studentId, [...(byStudent.get(r.studentId) ?? []), r])

    const students: TeacherReadingStudent[] = [...byStudent].map(([id, list]) => {
      const last = list.reduce((a, b) => (b.lastReadAt > a.lastReadAt ? b : a))
      return { id, pagesToday: pagesOn(list, today, tz), streak: streakOf(readingDays(list, tz), today).days, bookId: last.fileId }
    })
    const summary: ReadingSummary = {
      role: 'teacher',
      students,
      books: books
        .map(b => {
          const readers = [...byStudent]
            .map(([id, list]) => ({ id, list: list.filter(r => r.fileId === b.id) }))
            .filter(x => x.list.some(r => dayKeyAt(r.lastReadAt, tz) >= recentKey))
            .map(x => ({ id: x.id, pagesToday: pagesOn(x.list, today, tz), goal: goalOf.get(`${b.id}:${x.id}`) ?? DEFAULT_DAILY_PAGES }))
          return { ...b, readers }
        })
        .filter(b => b.readers.length > 0),
    }
    return NextResponse.json(summary)
  } catch (e) {
    console.error('[GET /api/today/reading]', e)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
