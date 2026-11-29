'use client'

import {Archive, ArchiveRestore} from 'lucide-react'
import {useTranslations} from 'next-intl'
import type {CalendarTask} from '@/shared/types/Calendar/calendar.types'
import styles from './TaskArchiveButton.module.scss'

export function TaskArchiveButton({task, onArchive}: {
  task: Pick<CalendarTask, 'id' | 'archived' | 'completed'>
  onArchive: (id: string) => void
}) {
  const t = useTranslations('calendar')
  const label = t(task.archived ? 'taskRestore' : 'taskArchive')
  const Icon = task.archived ? ArchiveRestore : Archive
  if (!task.completed) return null

  return (
    <button type='button' className={styles.button} title={label} aria-label={label} onClick={event => {
      event.stopPropagation()
      onArchive(task.id)
    }}>
      <Icon size={13} aria-hidden='true' />
    </button>
  )
}
