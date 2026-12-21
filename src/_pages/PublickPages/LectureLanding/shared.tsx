'use client'

import { useEffect, useState } from 'react'
import s from './LectureLanding.module.scss'

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(m.matches)
    const on = () => setReduced(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return reduced
}

/** The record button of the site: dark, with the red dot of a live recording. */
export function StartButton({ label }: { label: string }) {
  return <button type="submit" form="lecture-record" className={s.cta}><span className={s.ctaDot} aria-hidden />{label}</button>
}
