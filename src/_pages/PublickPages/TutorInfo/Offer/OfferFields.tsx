import {useTranslations} from 'next-intl'
import {useId, useState} from 'react'
import {ChevronDown} from 'lucide-react'
import {CategorySelect} from '@/shared/ui/inputs/CategorySelect/CategorySelect'
import {durations, type useOfferSubject} from '../offerOptions'
import s from './OfferFields.module.scss'

export function SubjectField({subject, setId, unavailable, refetch}: ReturnType<typeof useOfferSubject>) {
  const t = useTranslations('tutorOffer')
  return (
    <div className={s.field}>
      {t('subject')}
      {unavailable ? (
        <button type="button" className={s.trigger} onClick={() => refetch()}>{t('retrySubjects')}</button>
      ) : (
        <CategorySelect compact canSelectMany={false} maxLevel={1}
          value={subject ? [subject.id] : []} onChange={ids => setId(ids[0])}
          placeholder={t('selectSubject')} triggerClassName={s.trigger} dropdownClassName={s.menu} />
      )}
    </div>
  )
}

export function DurationField({value, onChange}: {value: number; onChange: (minutes: number) => void}) {
  const t = useTranslations('tutorOffer')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(value)
  const id = useId()

  function select(minutes: number) {
    onChange(minutes)
    setOpen(false)
  }

  return (
    <div className={s.field}>
      {t('duration')}
      <div className={s.duration}>
        <button className={s.trigger} type="button" role="combobox"
          aria-label={t('duration')} aria-expanded={open} aria-controls={open ? id : undefined}
          aria-activedescendant={open ? id + active : undefined}
          onClick={() => {setActive(value); setOpen(!open)}}
          onBlur={() => setOpen(false)}
          onKeyDown={event => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              setOpen(true)
              const index = durations.indexOf(open ? active : value)
              const next = durations[(index + (event.key === 'ArrowDown' ? 1 : -1) + durations.length) % durations.length]
              setActive(next)
              requestAnimationFrame(() => document.getElementById(id + next)?.scrollIntoView({block: 'nearest'}))
            } else if (open && ['Enter', ' ', 'Escape'].includes(event.key)) {
              event.preventDefault()
              if (event.key === 'Escape') setOpen(false)
              else select(active)
            }
          }}>
          <span>{t('minutes', {count: value})}</span><ChevronDown size={18} aria-hidden />
        </button>
        {open && (
          <ul id={id} role="listbox" aria-label={t('duration')} className={s.menu}
            onMouseDown={event => event.preventDefault()}>
            {durations.map(n => (
              <li key={n} role="option" id={id + n} aria-selected={value === n} data-active={active === n}
                onMouseEnter={() => setActive(n)} onClick={() => select(n)}>{t('minutes', {count: n})}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
