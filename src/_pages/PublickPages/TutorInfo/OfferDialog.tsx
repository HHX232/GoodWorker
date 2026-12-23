'use client'

import {useTranslations} from 'next-intl'
import {useEffect, useId, useRef, useState, type FormEvent} from 'react'
import {ArrowRight, UserRound, UsersRound, X} from 'lucide-react'
import {authLink} from '@/shared/lib/authReturn'
import {isTutorOfferDraft, publishTutorDraft, saveTutorOffer, type TutorDraft} from '@/shared/lib/tutorDraft'
import {todayFont} from '@/shared/lib/today/todayFont'
import {SubjectField, DurationField} from './Offer/OfferFields'
import {useOfferSubject} from './offerOptions'
import s from './OfferDialog.module.scss'

type Props = {initial?: TutorDraft & {categoryId: string}; guest: boolean; teacherId?: string; onClose: () => void}

export function OfferDialog({initial, guest, teacherId, onClose}: Props) {
  const t = useTranslations('tutorOffer')
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()
  const catalog = useOfferSubject(initial?.categoryId)
  const [duration, setDuration] = useState(initial?.duration ?? 60)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const requestId = useRef('')
  const [title, setTitle] = useState(initial?.subject ?? '')

  useEffect(() => {
    const modal = dialog.current!
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    modal.showModal()
    return () => {
      modal.close()
      document.body.style.overflow = overflow
    }
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const category = catalog.subject
    if (!category) {
      setError(t('missingSubject'))
      return
    }
    const draft = {
      title: title.trim(),
      subject: category.name,
      categoryId: category.id,
      duration,
      price: Number(form.get('price')),
      group: form.get('format') === 'group'
    }
    if (!isTutorOfferDraft(draft)) {
      setError(t('invalid'))
      return
    }
    setError('')
    setBusy(true)
    if (guest) {
      const target = saveTutorOffer(draft)
      if (target) window.location.assign(authLink('/register', target) + '&role=teacher')
      else {
        setError(t('storageError'))
        setBusy(false)
      }
      return
    }
    try {
      requestId.current ||= crypto.randomUUID()
      await publishTutorDraft(draft, requestId.current, teacherId)
      window.location.assign('/teacher-profile')
    } catch {
      setError(t('publishError'))
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} className={`${todayFont.variable} ${s.dialog}`} aria-labelledby={heading}
      onCancel={event => {event.preventDefault(); if (!busy) onClose()}}
      onClick={event => {if (event.target === event.currentTarget && !busy) onClose()}}>
      <form onSubmit={submit} aria-busy={busy}>
        <header>
          <h2 id={heading}>{t('newListing')}</h2>
          <button className={s.close} type="button" disabled={busy} aria-label={t('close')} onClick={onClose}><X size={21} /></button>
        </header>
        <label>
          {t('title')}
          <input required autoFocus maxLength={120} value={title} placeholder={t('example')}
            onChange={event => setTitle(event.target.value)} />
        </label>
        <SubjectField {...catalog} />
        <fieldset>
          <legend>{t('format')}</legend>
          <div className={s.options}>
            <label><input type="radio" name="format" value="solo" defaultChecked /><UserRound size={17} aria-hidden />{t('solo')}</label>
            <label><input type="radio" name="format" value="group" /><UsersRound size={18} aria-hidden />{t('group')}</label>
          </div>
        </fieldset>
        <div className={s.row}>
          <DurationField value={duration} onChange={setDuration} />
          <label>
            {t('priceCurrency')}
            <input name="price" required type="number" inputMode="numeric" min="1" max="9999" defaultValue={initial?.price} placeholder="40" />
          </label>
        </div>
        {error && <p role="alert">{error}</p>}
        <button className={s.submit} disabled={busy}>
          {busy ? t('saving') : t('create')}
          <ArrowRight size={19} aria-hidden />
        </button>
      </form>
    </dialog>
  )
}
