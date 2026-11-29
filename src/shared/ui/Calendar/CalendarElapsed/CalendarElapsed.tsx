'use client'

import {useEffect, useState} from 'react'
import {elapsedCalendarFraction, type CalendarTimeWindow} from '@/shared/helpers/calendar/calendarElapsed'
import styles from './CalendarElapsed.module.scss'

export function useCalendarClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const tick = () => setNow(new Date())
    const interval = window.setInterval(tick, 60_000)
    window.addEventListener('focus', tick)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', tick)
    }
  }, [])
  return now
}

export function CalendarElapsed({dates, now, timing}: {dates: string[]; now: Date; timing?: CalendarTimeWindow}) {
  const fractions = dates.map(date => elapsedCalendarFraction(date, now, timing))
  if (!dates.length) return null

  return (
    <div className={styles.elapsed} data-calendar-elapsed aria-hidden='true' style={{gridTemplateColumns: `repeat(${dates.length}, minmax(0, 1fr))`}}>
      {dates.map((date, index) => (
        <span key={date} data-calendar-elapsed-day={date} style={{height: `${fractions[index] * 100}%`}} />
      ))}
    </div>
  )
}
