'use client'

import {useEffect, useLayoutEffect, useRef} from 'react'
import {createPortal} from 'react-dom'
import {useTranslations} from 'next-intl'
import type {CalendarTask} from '@/shared/types/Calendar/calendar.types'
import styles from './CalendarTaskContextMenu.module.scss'

interface MenuProps {
  title: string
  x: number
  y: number
  trigger: HTMLElement
  onClose: () => void
  actions: {label: string; run: () => void}[]
}

export function CalendarContextMenu({title, x, y, trigger, onClose, actions}: MenuProps) {
  const menu = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const element = menu.current
    if (!element) return
    const rect = element.getBoundingClientRect()
    element.style.left = `${Math.max(8, Math.min(x, window.innerWidth - rect.width - 8))}px`
    element.style.top = `${Math.max(8, Math.min(y, window.innerHeight - rect.height - 8))}px`
    element.querySelector('button')?.focus()
  }, [x, y])

  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) onClose()
    }
    window.addEventListener('pointerdown', closeOutside)
    window.addEventListener('resize', onClose)
    return () => {
      window.removeEventListener('pointerdown', closeOutside)
      window.removeEventListener('resize', onClose)
    }
  }, [onClose])

  return createPortal(
    <div ref={menu} className={styles.menu} role='menu' aria-label={title}
      onContextMenu={event => event.preventDefault()}
      onKeyDown={event => {
        if (event.key === 'Escape' || event.key === 'Tab') {
          if (event.key === 'Escape') event.preventDefault()
          trigger.focus()
          onClose()
          return
        }
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
        const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
        const step = event.key === 'ArrowDown' ? 1 : -1
        event.preventDefault()
        buttons[(index + step + buttons.length) % buttons.length]?.focus()
      }}>
      {actions.map(action => <button key={action.label} type='button' role='menuitem' onClick={action.run}>{action.label}</button>)}
    </div>, document.body,
  )
}

interface TaskMenuProps extends Omit<MenuProps, 'title' | 'actions'> {
  task: CalendarTask
  onOpen: () => void
  onEdit: () => void
  onToggle: () => void
}

export function CalendarTaskContextMenu({task, onOpen, onEdit, onToggle, ...menu}: TaskMenuProps) {
  const t = useTranslations('calendar.taskModal')
  return <CalendarContextMenu {...menu} title={task.title} actions={[
    {label: t('openTask'), run: onOpen},
    {label: t('edit'), run: onEdit},
    {label: t(task.completed ? 'unmarkDone' : 'completeTask'), run: onToggle},
  ]} />
}
