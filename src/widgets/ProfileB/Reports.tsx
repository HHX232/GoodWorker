'use client'

import Link from 'next/link'
import {useLocale} from 'next-intl'
import {ChartColumn, ReceiptText} from 'lucide-react'
import {rosterText} from './rosterText'
import styles from './Reports.module.scss'

export function Reports({teacherId}: {teacherId: string}) {
  const t = rosterText(useLocale())
  const path = '/statistics/' + encodeURIComponent(teacherId)
  return (
    <div className={styles.links}>
      <Link href={path + '?reports=1#assessments'} target='_blank' rel='noopener noreferrer'>
        <ChartColumn size={18} />
        {t('reports')}
      </Link>
      <Link href={path + '?receipts=1'} target='_blank' rel='noopener noreferrer'>
        <ReceiptText size={18} />
        {t('receipts')}
      </Link>
    </div>
  )
}
