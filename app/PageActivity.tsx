'use client'

import { useEffect, useRef } from 'react'

import { sendSiteActivity } from '@/shared/lib/sendSiteActivity'

export function PageActivity({action, audience}: {action: 'landing' | 'catalog'; audience?: string | null}) {
  const sent = useRef(false)
  useEffect(() => {
    const send = (event: string) => sendSiteActivity(event, audience)
    if (!sent.current) {
      sent.current = true
      send(action)
    }

    let highest = 0
    function scroll() {
      const travel = document.documentElement.scrollHeight - innerHeight
      if (travel <= 0) return
      const depth = Math.ceil(scrollY) / travel * 100
      for (const threshold of [25, 50, 75, 100]) {
        if (depth >= threshold && highest < threshold) {
          highest = threshold
          send(action + '_scroll' + threshold)
        }
      }
    }
    function click(event: MouseEvent) {
      if (!(event.target instanceof Element) || event.target.closest('.gw-cookie')) return
      const control = event.target.closest('a[href],button,[role="button"]')
      if (!control) return
      let kind = 'button'
      if (control instanceof HTMLAnchorElement) {
        kind = 'link'
        if (control.origin === location.origin) {
          const path = control.pathname.replace(/\/$/, '')
          if (path === '/teachers' || path.startsWith('/teachers/')) kind = 'tutors'
          if (path === '/lecture') kind = 'lecture'
          if (path === '/files') kind = 'files'
          if (path === '/info-pdf-to-test') kind = 'pdf_test'
          if (path.startsWith('/users/')) kind = 'profile'
          if (path === '/login') kind = 'login'
          if (path === '/register') kind = 'register'
        }
      }
      send(action + '_' + kind)
    }
    function change(event: Event) {
      if (event.target instanceof Element && event.target.matches('select,input[type=checkbox],input[type=radio]')) send(action + '_filter')
    }
    function play(event: Event) {
      if (event.target instanceof HTMLVideoElement && !event.target.matches('[aria-hidden=true]')) send(action + '_video')
    }
    window.addEventListener('scroll', scroll, {passive: true})
    document.addEventListener('click', click, true)
    document.addEventListener('change', change, true)
    document.addEventListener('play', play, true)
    return () => {
      window.removeEventListener('scroll', scroll)
      document.removeEventListener('click', click, true)
      document.removeEventListener('change', change, true)
      document.removeEventListener('play', play, true)
    }
  }, [action, audience])
  return null
}
