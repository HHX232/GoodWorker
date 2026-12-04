'use client'

import { ArrowUpRight, CalendarCheck2, X } from 'lucide-react'
import { useSession } from 'next-auth/react'
import { useTranslations } from 'next-intl'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import styles from './FirstServiceReminder.module.scss'

function FirstServiceReminder({ onCreate, onDismiss }: { onCreate: () => void; onDismiss: () => void }) {
  const t = useTranslations('dashboard.firstServiceReminder')
  return (
    <aside className={styles.firstServiceReminder} aria-labelledby="first-service-reminder-heading">
      <div className={styles.firstServiceIllustration} aria-hidden="true">
        <CalendarCheck2 size={32} strokeWidth={1.6} />
      </div>
      <div className={styles.firstServiceContent}>
        <div role="status">
          <h2 id="first-service-reminder-heading">{t('title')}</h2>
          <p>{t('description')}</p>
        </div>
        <button type="button" className={styles.firstServiceAction} onClick={onCreate}>
          {t('action')} <ArrowUpRight size={16} aria-hidden="true" />
        </button>
      </div>
      <button type="button" className={styles.firstServiceDismiss} aria-label={t('dismiss')} onClick={onDismiss}>
        <X size={18} aria-hidden="true" />
      </button>
    </aside>
  )
}

export function FirstServiceReminderTrigger() {
  const { data: session } = useSession()
  const user = session?.user
  const teacherId = user?.role === 'TEACHER' || user?.role === 'ADMIN' ? user.id : null
  const [visibleFor, setVisibleFor] = useState<string | null>(null)
  const request = useRef<{ id: string; result: Promise<boolean> } | null>(null)
  const router = useRouter()
  const pathname = usePathname()
  const onAuthPage = /^\/(?:login|register|forgot-password)(?:\/|$)/.test(pathname ?? '')

  useEffect(() => {
    if (!teacherId || onAuthPage) {
      request.current = null
      setVisibleFor(null)
      return
    }
    let active = true
    if (request.current?.id !== teacherId) {
      request.current = {
        id: teacherId,
        result: fetch('/api/services/first-service-reminder', { method: 'POST' })
          .then(async response => response.ok && (await response.json()).show === true)
          .catch(() => false),
      }
    }
    void request.current.result.then(show => {
      if (active && show) setVisibleFor(teacherId)
    })
    return () => { active = false }
  }, [teacherId, onAuthPage])

  if (!teacherId || onAuthPage || visibleFor !== teacherId) return null

  return createPortal(
    <FirstServiceReminder
      onDismiss={() => setVisibleFor(null)}
      onCreate={() => {
        setVisibleFor(null)
        router.push('/teacher-profile?createService=1')
      }}
    />,
    document.body,
  )
}
