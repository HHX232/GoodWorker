'use client'

import {useCallback, useRef, useState} from 'react'
import {useTranslations} from 'next-intl'
import s from './LandingPage.module.scss'

// ─── Interactive Calendar Mockup ───────────────────────────────
const PALETTE = [
  { color: '#ede9fe', border: '#a78bfa', text: '#5b21b6' },
  { color: '#e0f2fe', border: '#7dd3fc', text: '#0c4a6e' },
  { color: '#d1fae5', border: '#6ee7b7', text: '#065f46' },
  { color: '#fef3c7', border: '#fcd34d', text: '#78350f' },
  { color: '#fce7f3', border: '#f9a8d4', text: '#831843' },
  { color: '#fee2e2', border: '#fca5a5', text: '#7f1d1d' },
]
const STEP_PX = 34   // px per hour slot

interface CalEvent {
  id: number; day: number; top: number; h: number
  label: string; color: string; border: string; text: string
}

export function CalendarMockup({expanded = false}: {expanded?: boolean}) {
  const nextId = useRef(10)
  const t = useTranslations('LandingPage')
  const days  = [t('cal_mon'), t('cal_tue'), t('cal_wed'), t('cal_thu'), t('cal_fri'), t('cal_sat'), t('cal_sun')]
  const dates = [25, 26, 27, 28, 29, 30, 31]
  const TIMES = ['9:00', '10:00', '11:00', '12:00', '13:00', '14:00']
  const NEW_LABELS = [
    t('cal_ev1'), t('cal_ev2'), t('cal_ev3'), t('cal_ev4'), t('cal_ev5'), t('cal_ev6'), t('cal_ev7'),
  ]

  const [events, setEvents] = useState<CalEvent[]>([
    { id: 1, day: 1, top: 28,  h: 32, label: t('cal_ev_a'), ...PALETTE[0] },
    { id: 2, day: 1, top: 74,  h: 32, label: t('cal_ev_b'), ...PALETTE[1] },
    { id: 3, day: 2, top: 62,  h: 32, label: t('cal_ev_c'), ...PALETTE[4] },
    { id: 4, day: 3, top: 96,  h: 32, label: t('cal_ev_d'), ...PALETTE[2] },
    { id: 5, day: 5, top: 46,  h: 32, label: t('cal_ev_e'), ...PALETTE[3] },
  ])

  const [drag, setDrag] = useState<{
    id: number; startY: number; startTop: number; startDay: number
    colWidth: number; startX: number
  } | null>(null)

  const gridRef = useRef<HTMLDivElement>(null)

  // Create event by clicking on empty body area
  const handleBodyClick = (dayIdx: number, e: React.MouseEvent<HTMLDivElement>) => {
    // Ignore if we just finished a drag
    if (drag) return
    const rect = e.currentTarget.getBoundingClientRect()
    const relY = e.clientY - rect.top
    const pal  = PALETTE[nextId.current % PALETTE.length]
    const label = NEW_LABELS[nextId.current % NEW_LABELS.length]
    const top   = Math.min(5, Math.round(relY / STEP_PX)) * STEP_PX
    const id = nextId.current++
    setEvents(prev => [...prev, { id, day: dayIdx, top, h: 32, label, ...pal }])
  }

  // Start dragging
  const startDrag = useCallback((id: number, e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation()
    const ev = events.find(x => x.id === id)
    if (!ev) return
    const colWidth = gridRef.current ? gridRef.current.clientWidth / 7 : 60
    setDrag({ id, startY: e.clientY, startTop: ev.top, startDay: ev.day, colWidth, startX: e.clientX })
    gridRef.current?.setPointerCapture(e.pointerId)
  }, [events])

  const onDragMove = useCallback((e: React.PointerEvent) => {
    if (!drag) return
    const { id, startY, startTop, startDay, colWidth, startX } = drag
    const dy  = e.clientY - startY
    const dx  = e.clientX - startX
    const newTop = Math.max(0, Math.min(5, Math.round((startTop + dy) / STEP_PX))) * STEP_PX
    const dayDelta = Math.round(dx / colWidth)
    const newDay  = Math.max(0, Math.min(6, startDay + dayDelta))
    setEvents(prev => prev.map(ev =>
      ev.id === id ? { ...ev, top: newTop, day: newDay } : ev
    ))
  }, [drag])

  const onDragEnd = useCallback(() => { setDrag(null) }, [])

  const freeSlot = Array.from({length: 7 * TIMES.length}, (_, i) => ({
    day: i % 7, top: Math.floor(i / 7) * STEP_PX
  })).find(slot => !events.some(ev => ev.day === slot.day && Math.abs(ev.top - slot.top) < ev.h))

  const addEvent = () => {
    if (!freeSlot) return
    const id = nextId.current++
    const label = NEW_LABELS[id % NEW_LABELS.length]
    setEvents(prev => [...prev, {id, ...freeSlot, h: 32, label, ...PALETTE[id % PALETTE.length]}])
  }

  return (
    <div className={expanded ? s.cal_mockup + " " + s.expanded : s.cal_mockup} onPointerMove={onDragMove} onPointerUp={onDragEnd} onPointerCancel={onDragEnd}>
      <div className={s.cal_header}>
        <span className={s.cal_month}>{t('cal_month')}</span>
        <button className={s.btn_red_sm} onClick={addEvent} disabled={!freeSlot}>{t('cal_add')}</button>
      </div>

      <div className={s.cal_grid}>
        <div className={s.cal_time_col}>
          {TIMES.map(h => (
            <div key={h} className={s.cal_time_label}>{h}</div>
          ))}
        </div>
        <div ref={gridRef} className={s.cal_days}>
          {days.map((d, i) => (
            <div key={d} className={s.cal_day_col}>
              <div className={s.cal_day_head}>
                <span className={s.cal_dow}>{d}</span>
                <span className={`${s.cal_date} ${i === 1 ? s.today : ''}`}>{dates[i]}</span>
              </div>
              <div
                className={s.cal_day_body}
                onClick={e => handleBodyClick(i, e)}
                style={{ cursor: 'crosshair' }}
              >
                {/* Grid lines */}
                {TIMES.map((_, hi) => (
                  <div key={hi} style={{
                    position: 'absolute', left: 0, right: 0,
                    top: hi * STEP_PX + (STEP_PX / 2),
                    borderTop: '1px dashed #f0f0f4',
                    pointerEvents: 'none',
                  }} />
                ))}

                {events.filter(ev => ev.day === i).map(ev => (
                  <div
                    key={ev.id}
                    className={s.cal_event}
                    onClick={e => e.stopPropagation()}
                    onPointerDown={e => startDrag(ev.id, e)}
                    style={{
                      top: ev.top, height: ev.h,
                      background: ev.color, borderLeft: `3px solid ${ev.border}`, color: ev.text,
                      cursor: 'grab', userSelect: 'none', touchAction: 'none',
                      transition: drag?.id === ev.id ? 'none' : 'top 0.12s, left 0.12s',
                    }}
                  >
                    {ev.label}
                  </div>
                ))}

                {i === 1 && <div className={s.now_line}><span className={s.now_dot} /></div>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
