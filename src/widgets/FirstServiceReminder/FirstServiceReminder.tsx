'use client'

import { ArrowUpRight, CalendarCheck2, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { createPortal } from 'react-dom'
import styles from './FirstServiceReminder.module.scss'

export function FirstServiceReminder({ onCreate, onDismiss }: { onCreate: () => void; onDismiss: () => void }) {
  const t = useTranslations('dashboard.firstServiceReminder')
  return createPortal(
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
          {t('createOffer')} <ArrowUpRight size={16} aria-hidden="true" />
        </button>
      </div>
      <button type="button" className={styles.firstServiceDismiss} aria-label={t('dismiss')} onClick={onDismiss}>
        <X size={18} aria-hidden="true" />
      </button>
    </aside>, document.body
  )
}
