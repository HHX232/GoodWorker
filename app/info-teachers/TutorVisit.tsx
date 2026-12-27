'use client'

import { useEffect, useRef } from 'react'
import { YANDEX_METRIKA_ID } from '@/shared/lib/analytics'
import { directEntry } from '@/shared/lib/tutorTrial'
import { sendSiteActivity } from '@/shared/lib/sendSiteActivity'

export function TutorVisit({ variant }: { variant: 'lesson' | 'offer' }) {
  const sent = useRef('')
  useEffect(() => {
    if (window.parent !== window || sent.current === variant) return
    sent.current = variant
    if (directEntry(new URLSearchParams(location.search))) {
      const {ym} = window as Window & {ym?: (id: number, method: 'params', params: object) => void}
      try { ym?.(YANDEX_METRIKA_ID, 'params', { tutor_direct_v1: variant }) } catch {}
    }
    sendSiteActivity('tutor_' + variant, 'teacher')
  }, [variant])
  return <span hidden data-tutor-visit={variant} />
}
