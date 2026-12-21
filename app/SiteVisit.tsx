'use client'

import { useEffect, useRef } from 'react'
import { sendSiteActivity } from '@/shared/lib/sendSiteActivity'

export function SiteVisit() {
  const sent = useRef(false)
  useEffect(() => {
    if (sent.current || location.pathname.startsWith('/admin')) return
    sent.current = true
    sendSiteActivity('visit')
  }, [])
  return null
}
