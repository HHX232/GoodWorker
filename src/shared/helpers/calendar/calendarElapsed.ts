import {formatDateKey, timeToMinutes} from './calendar.helpers'

export const LONG_BLOCK_MINUTES = 180

export interface CalendarTimeWindow {
  startTime: string
  endTime: string
}

export function isLongCalendarBlock({startTime, endTime}: CalendarTimeWindow) {
  return timeToMinutes(endTime) - timeToMinutes(startTime) >= LONG_BLOCK_MINUTES
}

export function elapsedCalendarFraction(date: string, now: Date, timing?: CalendarTimeWindow) {
  const today = formatDateKey(now)
  if (!date || date > today) return 0
  if (date < today) return 1
  if (!timing) return 0
  const start = timeToMinutes(timing.startTime)
  const duration = timeToMinutes(timing.endTime) - start
  if (!Number.isFinite(duration) || duration <= 0) return 0
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  return Math.max(0, Math.min(1, (nowMinutes - start) / duration))
}
