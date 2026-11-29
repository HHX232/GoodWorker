import type {CalendarEvent} from '@/shared/types/Calendar/calendar.types'
import {EVENT_COLORS} from './calendar.helpers'

const completed = {bg: '#e3f6e9', title: '#22583a', time: '#39744f', border: '#91cfaa'}
const cancelled = {bg: '#eceef1', title: '#475467', time: '#5b6473', border: '#b7bec9'}

export function getCalendarEventPalette(event: Pick<CalendarEvent, 'color' | 'status'>) {
  if (event.status === 'completed') return completed
  if (event.status === 'cancelled') return cancelled
  return EVENT_COLORS[event.color] ?? EVENT_COLORS.purple
}
