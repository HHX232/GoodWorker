'use client'

import { useLayoutEffect } from 'react'

export function BoardEntry() {
  useLayoutEffect(() => {
    if (location.hash || window.scrollY > 0) return
    document.getElementById('board')?.scrollIntoView({ behavior: 'instant' })
  }, [])
  return null
}
