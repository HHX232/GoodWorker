// Правила дня для страницы /today: чистое ядро без React/Prisma.
// Сводит сырые ответы API в ленту дел и список людей. Даты — местные 'YYYY-MM-DD', как в календаре.
import { eventStudentIds } from '@/shared/helpers/calendar/eventBilling'
import { formatDateKey } from '@/shared/helpers/calendar/calendar.helpers'
import type { CalendarEvent, CalendarTask, LessonPlan } from '@/shared/types/Calendar/calendar.types'
import type { ReadingCover, ReadingSummary } from './readingModel'

export type TodayRole = 'teacher' | 'student'
export type TodayKind = 'lesson' | 'task' | 'homework' | 'deadline' | 'reading'

export function calendarPeriodProgress(period: {start: string; end: string}, date: string) {
  const dayMs = 86_400_000
  const start = Date.parse(period.start)
  const total = Math.round((Date.parse(period.end) - start) / dayMs) + 1
  const elapsed = Math.max(0, Math.min(total, Math.round((Date.parse(date) - start) / dayMs)))
  return {elapsed, total}
}

export interface TodayItem {
  id: string
  kind: TodayKind
  title: string
  description?: string
  period?: {start: string; end: string}
  checklist?: { text: string; completed: boolean }[]
  subtitle?: string
  person?: string
  start?: string
  end?: string
  done: boolean
  overdue: boolean
  href?: string
  sourceId: string
  /** урок: id ученика (у репетитора) или репетитора (у ученика) и план — для модалки на месте */
  personId?: string
  lessonPlan?: LessonPlan | null
  /** чтение: страниц сегодня / цель (у репетитора — сколько учеников выполнили цель / сколько читают); сдача файлов у репетитора: сдали / всего */
  progress?: { done: number; total: number }
  cover?: ReadingCover
  /** чтение ученика: где остановился */
  lastPage?: number
  /** чтение у репетитора: кто читает книгу */
  readers?: { id: string; pagesToday: number; goal: number }[]
  /** сдача файлов у ученика: имена уже сданных файлов */
  files?: string[]
}

export interface TodayPerson {
  id: string
  name: string
  initials: string
  avatarColor?: string
  avatarTextColor?: string
  avatarUrl?: string | null
  todayLessonAt?: string
  plan: { eventId: string; date: string; startTime: string; title: string; lessonPlan: LessonPlan } | null
}

export interface TodayDay {
  date: string
  items: TodayItem[]
  people: TodayPerson[]
  lessonDates: string[]
  lessonPeriods: {start: string; end: string}[]
  doneCount: number
  totalCount: number
  nextLessonStart?: string
}

export interface StudentPlanLesson {
  id: string
  teacherId: string
  title: string
  date: string
  startTime: string
  endTime: string
  status?: 'scheduled' | 'completed' | 'cancelled'
  lessonPlan: LessonPlan | null
}

// ── сырые ответы API (null — источник не ответил) ──────────────────────────
export interface TeacherRaw {
  calendar: { events: CalendarEvent[]; tasks: CalendarTask[]; categoryIds?: string[] } | null // GET /api/teacher/calendar
  students: { id: string; name: string; initials?: string; avatarColor?: string; avatarTextColor?: string; avatarUrl?: string | null }[] | null // GET /api/teacher/students
  homeworks: {
    id: string
    title: string
    assignments: { id: string; status: string; reviewedAt?: string | null; student?: { id: string; name: string } | null }[]
  }[] | null // GET /api/homework
  deadlines: { folderId: string; folderName: string; deadline: string; students: { submitted: boolean }[] }[] | null // GET /api/tutor-files/deadlines
  reading?: Extract<ReadingSummary, { role: 'teacher' }> | null // GET /api/today/reading
}

export interface StudentRaw {
  calendar: { events: CalendarEvent[] } | null // GET /api/student/calendar
  plans: { teachers: { id: string; name: string; avatarUrl: string | null }[]; lessons: StudentPlanLesson[] } | null // GET /api/today/plans
  homeworks: { id: string; title: string; dueAt: string | null; sendAt?: string | null; status: string; href?: string }[] | null // GET /api/homework/mine
  deadlines: {
    folderId: string; folderName: string; deadline: string; submitted: boolean
    subfolderId?: string | null; teacherId?: string; files?: string[]
  }[] | null // GET /api/tutor-files/deadlines/mine
  reading?: Extract<ReadingSummary, { role: 'student' }> | null // GET /api/today/reading
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Местная дата 'YYYY-MM-DD' — та же, что у календаря. */
export const localDateKey: (d: Date) => string = formatDateKey

/** Хоть один источник не ответил — лента частичная. */
export function isPartial(raw: TeacherRaw | StudentRaw): boolean {
  return Object.values(raw).some(v => v === null)
}

const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

/** Минут от `now` до 'HH:MM' того же дня (отрицательно, если прошло). */
export function minutesUntil(start: string, now: Date): number {
  const [h, m] = start.split(':').map(Number)
  return h * 60 + m - (now.getHours() * 60 + now.getMinutes())
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

interface Ctx { date: string; today: string; now: Date; nowTime: string; isToday: boolean }

function ctxOf(now: Date, date?: string): Ctx {
  const today = localDateKey(now)
  const d = date ?? today
  return { date: d, today, now, nowTime: hhmm(now), isToday: d === today }
}

type LessonLike = Pick<CalendarEvent, 'id' | 'title' | 'date' | 'endDate' | 'startTime' | 'endTime' | 'status' | 'description' | 'subject' | 'serviceTitle'>

function lessonOnDay(lesson: {date: string; endDate?: string}, date: string) {
  return lesson.date <= date && date <= (lesson.endDate ?? lesson.date)
}

function lessonItem(e: LessonLike & { lessonPlan?: LessonPlan | null }, ctx: Ctx, person: string | undefined, personId: string | undefined): TodayItem {
  const endDate = e.endDate ?? e.date
  const ended = endDate < ctx.today || (endDate === ctx.today && !!e.endTime && e.endTime <= ctx.nowTime)
  return {
    id: `lesson:${e.id}`,
    kind: 'lesson',
    title: e.title,
    ...(endDate > e.date && {period: {start: e.date, end: endDate}}),
    description: e.description || e.subject || e.serviceTitle || undefined,
    person,
    start: e.startTime || undefined,
    end: e.endTime || undefined,
    done: e.status === 'completed' || ended,
    overdue: false,
    sourceId: e.id,
    personId,
    lessonPlan: e.lessonPlan ?? null,
  }
}

const isLive = (e: { status?: string }) => e.status !== 'cancelled'

type PersonLesson = { id: string; title: string; date: string; endDate?: string; startTime: string; lessonPlan?: LessonPlan | null }
type PersonBase = Omit<TodayPerson, 'initials' | 'todayLessonAt' | 'plan'> & { initials?: string }

const byWhen = (a: PersonLesson, b: PersonLesson) => (a.date + a.startTime).localeCompare(b.date + b.startTime)

/** Человек + его живые уроки → время урока в выбранный день и ближайший план с сегодняшнего дня. */
function personOf(base: PersonBase, lessons: PersonLesson[], ctx: Ctx): TodayPerson {
  const sorted = [...lessons].sort(byWhen)
  const onDay = sorted.find(l => lessonOnDay(l, ctx.date))
  const next = sorted.find(l => (l.endDate ?? l.date) >= ctx.today && l.lessonPlan)
  return {
    ...base,
    initials: base.initials || initialsOf(base.name),
    ...(onDay ? { todayLessonAt: onDay.startTime } : {}),
    plan: next ? { eventId: next.id, date: next.date, startTime: next.startTime, title: next.title, lessonPlan: next.lessonPlan! } : null,
  }
}

function sortPeople(people: TodayPerson[]): TodayPerson[] {
  return [...people].sort((a, b) =>
    Number(!a.todayLessonAt) - Number(!b.todayLessonAt)
    || (a.todayLessonAt ?? '').localeCompare(b.todayLessonAt ?? '')
    || a.name.localeCompare(b.name))
}

/** просроченные → по времени → без времени (стабильно по названию). */
function sortItems(items: TodayItem[]): TodayItem[] {
  return [...items].sort((a, b) =>
    Number(b.overdue) - Number(a.overdue)
    || Number(!a.start) - Number(!b.start)
    || (a.start ?? '').localeCompare(b.start ?? '')
    || a.title.localeCompare(b.title))
}

function finish(ctx: Ctx, items: TodayItem[], people: TodayPerson[], lessons: LessonLike[]): TodayDay {
  const sorted = sortItems(items)
  const nextLessonStart = ctx.isToday
    ? sorted.filter(i => i.kind === 'lesson' && !i.done && i.start && i.start > ctx.nowTime)[0]?.start
    : undefined
  return {
    date: ctx.date,
    items: sorted,
    people,
    lessonDates: [...new Set(lessons.map(lesson => lesson.date))].sort(),
    lessonPeriods: lessons.flatMap(lesson => lesson.endDate && lesson.endDate > lesson.date
      ? [{start: lesson.date, end: lesson.endDate}] : []),
    doneCount: sorted.filter(i => i.done).length,
    totalCount: sorted.length,
    ...(nextLessonStart ? { nextLessonStart } : {}),
  }
}

export function buildTeacherDay(raw: TeacherRaw, now: Date, date?: string): TodayDay {
  const ctx = ctxOf(now, date)
  const events = (raw.calendar?.events ?? []).filter(isLive)
  const items: TodayItem[] = events
    .filter(e => lessonOnDay(e, ctx.date))
    .map(e => lessonItem(e, ctx, e.studentNames?.join(', ') || e.studentName, e.studentId))

  for (const t of raw.calendar?.tasks ?? []) {
    if (t.archived || !t.dueDate) continue
    const overdue = !t.completed && t.dueDate < ctx.today
    const period = t.startDate && t.startDate < t.dueDate ? {start: t.startDate, end: t.dueDate} : undefined
    const inPeriod = period && period.start <= ctx.date && ctx.date <= period.end
    if (!inPeriod && t.dueDate !== ctx.date && !(ctx.isToday && overdue)) continue
    items.push({
      id: `task:${t.id}`,
      kind: 'task',
      title: t.title,
      ...(period ? {period} : {}),
      description: t.description || undefined,
      checklist: t.checklistItems?.length ? t.checklistItems.map(c => ({ text: c.text, completed: c.completed })) : undefined,
      done: t.completed,
      overdue,
      sourceId: t.id,
    })
  }

  for (const hw of raw.homeworks ?? []) {
    for (const a of hw.assignments) {
      const reviewedOnDay = a.status === 'REVIEWED' && !!a.reviewedAt && localDateKey(new Date(a.reviewedAt)) === ctx.date
      // очередь на проверку — это «сейчас», её показываем только на сегодня
      if (!(a.status === 'SUBMITTED' && ctx.isToday) && !reviewedOnDay) continue
      items.push({
        id: `hw:${a.id}`, kind: 'homework', title: hw.title, person: a.student?.name, personId: a.student?.id,
        done: reviewedOnDay, overdue: false, href: `/homework/${a.id}`, sourceId: a.id,
      })
    }
  }

  for (const d of raw.deadlines ?? []) {
    const due = new Date(d.deadline)
    if (localDateKey(due) !== ctx.date) continue
    items.push({
      id: `dl:${d.folderId}`, kind: 'deadline', title: d.folderName, start: hhmm(due),
      done: d.students.length > 0 && d.students.every(s => s.submitted), overdue: false,
      sourceId: d.folderId, progress: { done: d.students.filter(s => s.submitted).length, total: d.students.length },
    })
  }

  // чтение — про «сегодня»: на другие дни страниц за день нет
  for (const b of ctx.isToday ? raw.reading?.books ?? [] : []) {
    const met = b.readers.filter(r => r.pagesToday >= r.goal).length
    items.push({
      id: `read:${b.id}`, kind: 'reading', title: b.title, done: met === b.readers.length, overdue: false,
      href: `/files/books/${b.id}`, sourceId: b.id, cover: b.cover, readers: b.readers,
      progress: { done: met, total: b.readers.length },
    })
  }

  const people = (raw.students ?? []).map(s => personOf(
    { id: s.id, name: s.name, initials: s.initials, avatarColor: s.avatarColor, avatarTextColor: s.avatarTextColor, avatarUrl: s.avatarUrl },
    events.filter(e => eventStudentIds(e).includes(s.id)), ctx))

  return finish(ctx, items, sortPeople(people), events)
}

export function buildStudentDay(raw: StudentRaw, now: Date, date?: string): TodayDay {
  const ctx = ctxOf(now, date)
  const teachers = raw.plans?.teachers ?? []
  const nameOf = new Map(teachers.map(t => [t.id, t.name]))

  // один урок может прийти из обоих источников (видеоурок, сохранённый в календаре) — план берём из plans
  const lessons = new Map<string, LessonLike & { teacherName?: string; teacherId?: string; lessonPlan?: LessonPlan | null }>()
  for (const e of raw.calendar?.events ?? []) lessons.set(e.id, e)
  for (const l of raw.plans?.lessons ?? []) lessons.set(l.id, { ...lessons.get(l.id), ...l, teacherName: nameOf.get(l.teacherId) })
  const live = [...lessons.values()].filter(isLive)

  const items: TodayItem[] = live
    .filter(l => lessonOnDay(l, ctx.date))
    .map(l => lessonItem(l, ctx, l.teacherName, l.teacherId))

  for (const h of raw.homeworks ?? []) {
    if (!h.dueAt || (h.sendAt && new Date(h.sendAt) > now)) continue
    const due = new Date(h.dueAt)
    const onDay = localDateKey(due) === ctx.date
    const done = h.status === 'SUBMITTED' || h.status === 'REVIEWED'
    const overdue = !done && due < now
    if (!onDay && !(ctx.isToday && overdue)) continue
    items.push({
      id: `hw:${h.id}`, kind: 'homework', title: h.title, start: onDay ? hhmm(due) : undefined,
      done, overdue, href: h.href ?? `/homework/${h.id}`, sourceId: h.id,
    })
  }

  for (const d of raw.deadlines ?? []) {
    const due = new Date(d.deadline)
    if (localDateKey(due) !== ctx.date) continue
    items.push({
      id: `dl:${d.folderId}`, kind: 'deadline', title: d.folderName, start: hhmm(due),
      done: d.submitted, overdue: !d.submitted && due < now,
      sourceId: d.folderId, files: d.files ?? [], personId: d.teacherId,
    })
  }

  for (const b of ctx.isToday ? raw.reading?.books ?? [] : []) {
    items.push({
      id: `read:${b.id}`, kind: 'reading', title: b.title, done: b.pagesToday >= b.goal, overdue: false,
      href: `/files/books/${b.id}`, sourceId: b.id, cover: b.cover, lastPage: b.lastPage,
      progress: { done: b.pagesToday, total: b.goal },
    })
  }

  // уроки из /api/student/calendar знают только имя репетитора — сопоставляем по id из plans,
  // иначе по имени, но лишь когда оно уникально среди его репетиторов
  const nameCount = new Map<string, number>()
  for (const t of teachers) nameCount.set(t.name, (nameCount.get(t.name) ?? 0) + 1)
  const people = teachers.map(t => personOf({ id: t.id, name: t.name, avatarUrl: t.avatarUrl },
    live.filter(l => l.teacherId ? l.teacherId === t.id : nameCount.get(t.name) === 1 && l.teacherName === t.name), ctx))

  return finish(ctx, items, sortPeople(people), live)
}
