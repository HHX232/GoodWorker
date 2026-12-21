'use client'

import { sendSiteActivity } from '@/shared/lib/sendSiteActivity'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { lectureRecorder } from '../recorder/lectureRecorder'

export function useStartLecture(signedIn: boolean, onLogin: () => void, title = '', keepAudio = false) {
  const router = useRouter()
  const t = useTranslations('lecture')
  const [starting, setStarting] = useState(false)
  const start = async () => {
    if (starting) return
    sendSiteActivity('notes_start')
    if (!signedIn) { sendSiteActivity('notes_login'); onLogin(); return }
    setStarting(true)
    try {
      const res = await fetch('/api/lecture', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: title.trim(), keepAudio }) })
      const body = await res.json().catch(() => ({}))
      if (res.status === 401) { sendSiteActivity('notes_login'); setStarting(false); onLogin(); return }
      if (res.status === 403 || body.error === 'STT_UNAVAILABLE') {
        sendSiteActivity('notes_record_error')
        toast.error(t(res.status === 403 ? 'vipRequiredLong' : 'sttNotConfigured'))
        setStarting(false)
        return
      }
      if (!res.ok) throw new Error(body.error ?? 'FAILED')
      const ok = await lectureRecorder.start(body.lecture.id, 0, 0)
      sendSiteActivity(ok ? 'notes_recording' : 'notes_record_error')
      if (!ok) {
        const err = lectureRecorder.getState().error
        toast.error(err === 'MIC_DENIED' ? t('micDenied') : err === 'UNSUPPORTED' ? t('micUnsupported') : t('micFailed'))
      }
      router.push(`/lecture/${body.lecture.id}`)
    } catch {
      sendSiteActivity('notes_record_error')
      toast.error(t('createFailed'))
      setStarting(false)
    }
  }

  return { start, starting, startingLabel: t('starting') }
}
