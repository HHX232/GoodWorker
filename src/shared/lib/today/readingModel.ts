// Чтение на «Сегодня»: серия дней, страницы за день, дневная цель. Чистое ядро без Prisma —
// сервер (GET /api/today/reading) кормит его строками TutorBookRead, клиент получает готовую сводку.

/** Цель по умолчанию, пока ученик не задал свою. */
export const DEFAULT_DAILY_PAGES = 10
export const MIN_DAILY_PAGES = 1
export const MAX_DAILY_PAGES = 200
/** Сколько дней подряд можно не читать: на следующий пропущенный день серия сгорает. */
export const STREAK_GRACE_DAYS = 2

export interface ReadingStreak {
  /** дней чтения в текущей серии; 0 — серии нет */
  days: number
  readToday: boolean
  /** сколько ещё дней, включая сегодня, можно не читать; 0 — сегодня последний шанс */
  idleLeft: number
  /** последние 7 дней, сегодня — последний */
  week: boolean[]
}

export interface ReadingCover { url: string | null; spineColor: string }

export interface StudentReadingBook {
  id: string
  title: string
  cover: ReadingCover
  pageCount: number | null
  lastPage: number
  pagesToday: number
  goal: number
}

export interface TeacherReadingStudent {
  id: string
  pagesToday: number
  streak: number
  /** книга, которую читал последней */
  bookId: string | null
}

export interface TeacherReadingBook {
  id: string
  title: string
  cover: ReadingCover
  readers: { id: string; pagesToday: number; goal: number }[]
}

export type ReadingSummary =
  | { role: 'student'; streak: ReadingStreak; books: StudentReadingBook[] }
  | { role: 'teacher'; students: TeacherReadingStudent[]; books: TeacherReadingBook[] }

/** Строка TutorBookRead: страница, впервые и в последний раз открытая. */
export interface ReadRow { fileId: string; page: number; firstReadAt: Date; lastReadAt: Date }

/** Местная дата 'YYYY-MM-DD' клиента по смещению `Date#getTimezoneOffset()` (минуты, UTC − местное). */
export function dayKeyAt(d: Date, tzOffsetMin: number): string {
  return new Date(d.getTime() - tzOffsetMin * 60_000).toISOString().slice(0, 10)
}

const dayNum = (key: string) => Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10)) / 86_400_000

export function shiftKey(key: string, delta: number): string {
  return new Date((dayNum(key) + delta) * 86_400_000).toISOString().slice(0, 10)
}

/**
 * Дни, в которые человек читал. ponytail: TutorBookRead хранит у страницы только первый и последний день —
 * повторное чтение одной и той же страницы несколько дней подряд оставляет лишь последний; точный
 * журнал по дням (таблица «день → страницы») — если серия начнёт расходиться с ощущениями учеников.
 */
export function readingDays(rows: ReadRow[], tzOffsetMin: number): Set<string> {
  const days = new Set<string>()
  for (const r of rows) {
    days.add(dayKeyAt(r.firstReadAt, tzOffsetMin))
    days.add(dayKeyAt(r.lastReadAt, tzOffsetMin))
  }
  return days
}

/** Страниц прочитано в день `today` (страница считается, если её открывали сегодня). */
export function pagesOn(rows: ReadRow[], today: string, tzOffsetMin: number): number {
  return rows.filter(r => dayKeyAt(r.lastReadAt, tzOffsetMin) === today).length
}

/**
 * Серия с запасом: между двумя днями чтения допускается до STREAK_GRACE_DAYS пустых дней.
 * Живёт, пока с последнего чтения прошло не больше запаса (сегодня ещё можно спасти).
 */
export function streakOf(days: Set<string>, today: string): ReadingStreak {
  const week = Array.from({ length: 7 }, (_, i) => days.has(shiftKey(today, i - 6)))
  const sorted = [...days].filter(d => d <= today).sort().reverse()
  const readToday = sorted[0] === today
  if (sorted.length === 0) return { days: 0, readToday: false, idleLeft: 0, week }

  const gap = dayNum(today) - dayNum(sorted[0])
  const maxGap = STREAK_GRACE_DAYS + 1
  if (gap > maxGap) return { days: 0, readToday: false, idleLeft: 0, week }

  let n = 1
  while (n < sorted.length && dayNum(sorted[n - 1]) - dayNum(sorted[n]) <= maxGap) n++
  return { days: n, readToday, idleLeft: maxGap - Math.max(gap, 1), week }
}

/** Цель из запроса: целое в допустимых границах, иначе null. */
export function parseGoal(v: unknown): number | null {
  return Number.isInteger(v) && (v as number) >= MIN_DAILY_PAGES && (v as number) <= MAX_DAILY_PAGES ? (v as number) : null
}
