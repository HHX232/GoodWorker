'use client'

import {useEffect, useRef, useState, type MouseEvent, type PointerEvent} from 'react'
import {HOUR_HEIGHT, minutesToTime, roundToHalfHour, type CalendarGridHours} from '@/shared/helpers/calendar/calendar.helpers'

type Point = {date: string; minutes: number}
type Selection = {start: Point; end: Point}
type CellClick = (date: string, startTime: string, endTime: string, endDate?: string) => void

const TRACK = '[data-task-time-date]'
const INTERACTIVE = '[data-event], button, a, input, select, textarea'

function pointFromTrack(track: HTMLElement, y: number, minMinute: number, maxMinute: number): Point {
  const snapped = roundToHalfHour((y - track.getBoundingClientRect().top) * 60 / HOUR_HEIGHT + minMinute)
  return {date: track.dataset.taskTimeDate!, minutes: Math.max(minMinute, Math.min(maxMinute, snapped))}
}

function toSelection(origin: Point, target: Point, maxMinute: number): Selection {
  const [startDate, endDate] = origin.date <= target.date
    ? [origin.date, target.date] : [target.date, origin.date]
  let start = Math.min(origin.minutes, target.minutes)
  let end = Math.max(origin.minutes, target.minutes)
  if (start === end) {
    if (end === maxMinute) start = lastStartMinute(maxMinute)
    else end = Math.min(maxMinute, start + 30)
  }
  return {start: {date: startDate, minutes: start}, end: {date: endDate, minutes: end}}
}

function lastStartMinute(maxMinute: number) {
  return Math.floor((maxMinute - 1) / 30) * 30
}

export function selectionStyle(selection: Selection | null, date: string, startHour: number) {
  if (!selection || date < selection.start.date || date > selection.end.date) return
  const first = date === selection.start.date
  const last = date === selection.end.date
  return {
    top: (selection.start.minutes - startHour * 60) / 60 * HOUR_HEIGHT,
    height: (selection.end.minutes - selection.start.minutes) / 60 * HOUR_HEIGHT,
    left: first ? 3 : -1,
    right: last ? 3 : 0,
    borderLeftWidth: first ? undefined : 0,
    borderRightWidth: last ? undefined : 0,
    borderRadius: first && last ? '5px' : first ? '5px 0 0 5px' : last ? '0 5px 5px 0' : '0',
  }
}

export function useCalendarRangeSelection(onCellClick: CellClick, enabled: boolean, {startHour, endHour}: CalendarGridHours) {
  const minMinute = startHour * 60
  const maxMinute = Math.min(24 * 60 - 1, endHour * 60)
  const [selection, setSelection] = useState<Selection | null>(null)
  const drag = useRef<{id: number; x: number; y: number; track: HTMLElement; origin: Point; moved: boolean} | null>(null)
  const suppressClick = useRef(false)

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      const current = drag.current
      if (event.key !== 'Escape' || !current) return
      drag.current = null
      suppressClick.current = true
      if (current.track.hasPointerCapture(current.id)) current.track.releasePointerCapture(current.id)
      setSelection(null)
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [])

  const pointUnderPointer = (event: PointerEvent<HTMLDivElement>) => {
    const track = document.elementsFromPoint(event.clientX, event.clientY)
      .map(element => element.closest<HTMLElement>(TRACK))
      .find(element => element && event.currentTarget.contains(element))
    return track ? pointFromTrack(track, event.clientY, minMinute, maxMinute) : null
  }

  const cancel = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== event.pointerId) return
    suppressClick.current = drag.current.moved
    drag.current = null
    setSelection(null)
  }

  return {
    selection,
    gridHandlers: {
      onPointerDown(event: PointerEvent<HTMLDivElement>) {
        if (event.button !== 0 || !event.isPrimary) return
        suppressClick.current = false
        // Keep touch scrolling and its tap-to-create behavior.
        if (!enabled || event.pointerType === 'touch') return
        const target = event.target as Element
        const track = target.closest<HTMLElement>(TRACK)
        if (!track || track.contains(target.closest(INTERACTIVE))) return
        track.setPointerCapture(event.pointerId)
        drag.current = {id: event.pointerId, x: event.clientX, y: event.clientY, track,
          origin: pointFromTrack(track, event.clientY, minMinute, maxMinute), moved: false}
      },
      onPointerMove(event: PointerEvent<HTMLDivElement>) {
        const current = drag.current
        if (!current || current.id !== event.pointerId) return
        if (!current.moved && Math.hypot(event.clientX - current.x, event.clientY - current.y) < 6) return
        current.moved = true
        const point = pointUnderPointer(event)
        setSelection(point ? toSelection(current.origin, point, maxMinute) : null)
      },
      onPointerUp(event: PointerEvent<HTMLDivElement>) {
        const current = drag.current
        if (!current || current.id !== event.pointerId) return
        drag.current = null
        setSelection(null)
        if (!current.moved) return
        suppressClick.current = true
        const point = pointUnderPointer(event)
        if (!point) return
        const {start, end} = toSelection(current.origin, point, maxMinute)
        onCellClick(start.date, minutesToTime(start.minutes), minutesToTime(end.minutes),
          end.date === start.date ? undefined : end.date)
      },
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
      onClickCapture(event: MouseEvent<HTMLDivElement>) {
        if (!suppressClick.current) return
        suppressClick.current = false
        event.stopPropagation()
      },
    },
    handleCellClick(event: MouseEvent<HTMLDivElement>) {
      if (!enabled || event.currentTarget.contains((event.target as Element).closest(INTERACTIVE))) return
      const {date, minutes} = pointFromTrack(event.currentTarget, event.clientY, minMinute, maxMinute)
      const start = minutes === maxMinute ? lastStartMinute(maxMinute) : minutes
      onCellClick(date, minutesToTime(start), minutesToTime(Math.min(maxMinute, start + 60)))
    },
  }
}
