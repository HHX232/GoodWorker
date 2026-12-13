'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { lectureRecorder } from '../recorder/lectureRecorder'

export function useStartLecture(signedIn: boolean, onLogin: () => void, title = '', keepAudio = false) {
  const router = useRouter()
  const t = useTranslations('lecture')
  const locale = useLocale()
  const [starting, setStarting] = useState(false)
  const start = async () => {
    if (!signedIn) { onLogin(); return }
    if (starting) return
    setStarting(true)
    try {
      const fallback = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date())
      const res = await fetch('/api/lecture', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: title.trim() || t('defaultTitle', { date: fallback }), keepAudio }) })
      const body = await res.json().catch(() => ({}))
      if (res.status === 401) { setStarting(false); onLogin(); return }
      if (res.status === 403 || body.error === 'STT_UNAVAILABLE') {
        toast.error(t(res.status === 403 ? 'vipRequiredLong' : 'sttNotConfigured'))
        setStarting(false)
        return
      }
      if (!res.ok) throw new Error(body.error ?? 'FAILED')
      const ok = await lectureRecorder.start(body.lecture.id, 0, 0)
      if (!ok) {
        const err = lectureRecorder.getState().error
        toast.error(err === 'MIC_DENIED' ? t('micDenied') : err === 'UNSUPPORTED' ? t('micUnsupported') : t('micFailed'))
      }
      router.push(`/lecture/${body.lecture.id}`)
    } catch {
      toast.error(t('createFailed'))
      setStarting(false)
    }
  }

  return { start, starting, startingLabel: t('starting') }
}
