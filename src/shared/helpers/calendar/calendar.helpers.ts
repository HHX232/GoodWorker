import {CalendarEvent} from '@/shared/types/Calendar/calendar.types'

export const HOUR_HEIGHT = 56
export const DAY_START_HOUR = 6
export const DAY_END_HOUR = 23

export interface CalendarGridHours {
  startHour: number
  endHour: number
}

export const DAYS_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

export const MONTHS_GEN = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря'
]

export const EVENT_COLORS: Record<string, {bg: string; title: string; time: string; border: string}> = {
  purple: {bg: '#EEEDFE', title: '#3C3489', time: '#534AB7', border: '#CECBF6'},
  teal: {bg: '#E1F5EE', title: '#085041', time: '#0F6E56', border: '#9FE1CB'},
  pink: {bg: '#FBEAF0', title: '#72243E', time: '#993556', border: '#F4C0D1'},
  amber: {bg: '#FAEEDA', title: '#633806', time: '#854F0B', border: '#FAC775'},
  blue: {bg: '#E6F1FB', title: '#0C447C', time: '#185FA5', border: '#B5D4F4'},
  coral: {bg: '#FAECE7', title: '#712B13', time: '#993C1D', border: '#F5C4B3'}
}

export function getWeekDays(referenceDate: Date): Date[] {
  const date = new Date(referenceDate)
  const day = date.getDay()
  const diff = day === 0 ? -6 : 1 - day
  date.setDate(date.getDate() + diff)
  return Array.from({length: 7}, (_, i) => {
    const d = new Date(date)
    d.setDate(date.getDate() + i)
    return d
  })
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
export function calendarDateFromTimestamp(value: string | null): string | undefined {
  if (!value) return undefined
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const date = new Date(value)
  return Number.isFinite(date.getTime()) ? formatDateKey(date) : undefined
}

export function isToday(date: Date): boolean {
  const today = new Date()
  return (
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear()
  )
}

export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

export function getCalendarGridHours(intervals: {startTime: string; endTime: string}[]): CalendarGridHours {
  let startHour = DAY_START_HOUR
  let endHour = DAY_END_HOUR
  for (const interval of intervals) {
    const start = timeToMinutes(interval.startTime)
    const end = timeToMinutes(interval.endTime)
    if (Number.isFinite(start) && start >= 0 && start < 24 * 60) {
      startHour = Math.min(startHour, Math.floor(start / 60))
    }
    if (Number.isFinite(end) && end > 0 && end <= 24 * 60) {
      endHour = Math.max(endHour, Math.ceil(end / 60))
    }
  }
  return {startHour, endHour}
}

export function getEventTop(startTime: string, startHour = DAY_START_HOUR): number {
  const startMinutes = timeToMinutes(startTime)
  const offsetMinutes = startMinutes - startHour * 60
  return (offsetMinutes / 60) * HOUR_HEIGHT
}

export function getEventHeight(startTime: string, endTime: string): number {
  const duration = timeToMinutes(endTime) - timeToMinutes(startTime)
  return (duration / 60) * HOUR_HEIGHT
}

export function getCurrentTimeTop(now = new Date(), {
  startHour = DAY_START_HOUR,
  endHour = DAY_END_HOUR,
}: Partial<CalendarGridHours> = {}): number {
  const minutes = now.getHours() * 60 + now.getMinutes()
  const offsetMinutes = minutes - startHour * 60
  if (offsetMinutes < 0) return 0
  const maxTop = (endHour - startHour) * HOUR_HEIGHT
  return Math.min((offsetMinutes / 60) * HOUR_HEIGHT, maxTop)
}

export function getEventsForDay(events: CalendarEvent[], dateKey: string): CalendarEvent[] {
  return events.filter((e) => e.date === dateKey)
}

export function formatMonthYear(date: Date, locale = 'ru-RU'): string {
  return date.toLocaleDateString(locale, {month: 'long', year: 'numeric'})
}

export function getLocaleDayShorts(locale: string): string[] {
  const intlLocale = locale === 'ru' ? 'ru-RU' : 'en-US'
  const MONDAY_SEED = new Date(2024, 0, 1)
  return Array.from({length: 7}, (_, i) => {
    const d = new Date(MONDAY_SEED)
    d.setDate(1 + i)
    return new Intl.DateTimeFormat(intlLocale, {weekday: 'short'}).format(d)
  })
}

export function roundToHalfHour(minutes: number): number {
  return Math.round(minutes / 30) * 30
}

export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24
  const m = minutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function formatDateRu(dateStr: string, locale = 'ru-RU'): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(locale, {day: 'numeric', month: 'long', year: 'numeric'})
}

export function eventsOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  const aS = timeToMinutes(aStart)
  const aE = timeToMinutes(aEnd)
  const bS = timeToMinutes(bStart)
  const bE = timeToMinutes(bEnd)
  return aS < bE && aE > bS
}

export interface EventLayout {
  event: import('@/shared/types/Calendar/calendar.types').CalendarEvent
  col: number   // column index within the overlap group (0-based)
  cols: number  // total columns in the group
}

/**
 * Assign overlap columns so simultaneous events are rendered side-by-side (stacked left-to-right).
 */
export function layoutDayEvents(
  events: import('@/shared/types/Calendar/calendar.types').CalendarEvent[]
): EventLayout[] {
  if (!events.length) return []

  // Sort by start time, then by event id for stable ordering
  const sorted = [...events].sort((a, b) => {
    const diff = timeToMinutes(a.startTime) - timeToMinutes(b.startTime)
    return diff !== 0 ? diff : a.id.localeCompare(b.id)
  })

  const result: EventLayout[] = sorted.map(e => ({ event: e, col: 0, cols: 1 }))

  // Build overlap groups using a greedy interval sweep
  let groupStart = 0
  while (groupStart < sorted.length) {
    let groupEnd = groupStart + 1
    let maxEnd = timeToMinutes(sorted[groupStart].endTime)

    while (groupEnd < sorted.length && timeToMinutes(sorted[groupEnd].startTime) < maxEnd) {
      maxEnd = Math.max(maxEnd, timeToMinutes(sorted[groupEnd].endTime))
      groupEnd++
    }

    // Assign columns within this overlap group greedily
    const endTimes: number[] = []

    for (let i = groupStart; i < groupEnd; i++) {
      const startMin = timeToMinutes(sorted[i].startTime)
      // Find the first column whose last event has ended
      let assignedCol = endTimes.findIndex(e => e <= startMin)
      if (assignedCol === -1) assignedCol = endTimes.length
      endTimes[assignedCol] = timeToMinutes(sorted[i].endTime)
      result[i].col = assignedCol
    }

    // Set actual column count = max column used + 1
    const maxCol = Math.max(...result.slice(groupStart, groupEnd).map(r => r.col))
    for (let i = groupStart; i < groupEnd; i++) {
      result[i].cols = maxCol + 1
    }

    groupStart = groupEnd
  }

  return result
}
