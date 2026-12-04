'use client'

import { X } from 'lucide-react'
import { ServiceCard } from '@/shared/ui/Service/ServiceCard/ServiceCard'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useId, useRef, useState } from 'react'
import { CURRENCIES } from '@/shared/utils/currencyConverter'
import { uploadFile } from '@/shared/lib/uploadFile'
import { ServicePhotoPicker } from './ServicePhotoPicker'
import styles from './CreateServiceModal.module.scss'

interface Offer {
  id: string
  photoPath: string | null
  replacementPhoto?: string | null
  title: string
  description: string
  categoryId: string | null
  duration: number
  isGroup: boolean
  price: number | null
  needsPrice: boolean
  currency: string
  timeFrom: string
  timeTo: string
}

export function KufarImport({ source, categories, onBack, onCreated, onClose }: {
  source: 'kufar' | 'ai'
  categories: { id: string; name: string }[]
  onBack: () => void
  onCreated: (service: unknown) => void
  onClose: () => void
}) {
  const t = useTranslations('serviceImport')
  const fields = useTranslations('dashboard.createService')
  const locale = useLocale()
  const headingId = useId()
  const formId = useId()
  const isAi = source === 'ai'
  const [input, setInput] = useState('')
  const [offers, setOffers] = useState<Offer[] | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [failedPhotos, setFailedPhotos] = useState<string[]>([])
  const [partial, setPartial] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [timeFrom, setTimeFrom] = useState('09:00')
  const [timeTo, setTimeTo] = useState('21:00')

  const dialogRef = useRef<HTMLDialogElement>(null)
  const loadController = useRef<AbortController | null>(null)
  const closeDisabled = busy && (!isAi || offers !== null)
  const uploadedPhotos = useRef(new Map<string, string>())

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => {
      const current = loadController.current
      loadController.current = null
      current?.abort()
      dialog?.close()
    }
  }, [])

  async function loadOffers(event: React.FormEvent) {
    event.preventDefault()
    if (loadController.current) return
    const controller = new AbortController()
    loadController.current = controller
    const timeout = isAi ? setTimeout(() => controller.abort(), 90_000) : undefined
    setBusy(true)
    setError('')
    try {
      const response = await fetch(isAi ? '/api/services/import-ai' : '/api/services/import-kufar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isAi ? { text: input, locale } : { url: input }),
        signal: controller.signal,
      })
      const data = await response.json()
      if (loadController.current !== controller) return
      if (!response.ok) {
        const key = ['invalidUrl', 'invalidText', 'unavailable', 'rateLimited'].includes(data.error)
          ? data.error as 'invalidUrl' | 'invalidText' | 'unavailable' | 'rateLimited'
          : isAi ? 'aiFailed' : 'kufarFailed'
        setError(t(key))
        return
      }
      setOffers(data.offers)
      setPartial(data.partial)
      setTimeFrom(data.offers[0]?.timeFrom ?? '09:00')
      setTimeTo(data.offers[0]?.timeTo ?? '21:00')
    } catch {
      if (loadController.current === controller) setError(t(isAi ? 'aiFailed' : 'kufarFailed'))
    } finally {
      clearTimeout(timeout)
      if (loadController.current === controller) {
        loadController.current = null
        setBusy(false)
      }
    }
  }

  function updateOffer(id: string, changes: Partial<Offer>) {
    setOffers(current => current?.map(offer => offer.id === id ? { ...offer, ...changes } : offer) ?? null)
  }

  async function publishOffers(event: React.FormEvent) {
    event.preventDefault()
    if (!offers?.length) return
    const incomplete = offers.find(offer => !offer.title.trim() || !offer.price || offer.price <= 0 || offer.needsPrice || offer.duration < 15 || offer.duration > 180)
    if (incomplete) {
      setEditingId(incomplete.id)
      setError(t('checkFields'))
      return
    }
    if (timeFrom >= timeTo) {
      setError(t('checkHours'))
      return
    }

    setBusy(true)
    setError('')
    let published = 0
    try {
      for (const offer of offers) {
        let photoUrl = offer.replacementPhoto === undefined ? uploadedPhotos.current.get(offer.id) : offer.replacementPhoto
        if (offer.photoPath && offer.replacementPhoto === undefined && !photoUrl) {
          const photo = await fetch(photoEndpoint(offer.photoPath))
          if (!photo.ok) {
            setEditingId(offer.id)
            setError(t('photoFailed', { title: offer.title }))
            return
          }
          const blob = await photo.blob()
          const filename = offer.photoPath.split('/').pop()!
          photoUrl = await uploadFile(new File([blob], filename, { type: blob.type }), 'service-photos')
          uploadedPhotos.current.set(offer.id, photoUrl)
        }
        const response = await fetch('/api/services', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: offer.title,
            photoUrl,
            description: offer.description,
            categoryId: offer.categoryId,
            duration: offer.duration,
            isGroup: offer.isGroup,
            price: offer.price,
            currency: offer.currency,
            timeFrom,
            timeTo,
          }),
        })
        if (!response.ok) throw new Error('Service creation failed')
        const { service } = await response.json()
        published++
        setOffers(current => current?.filter(item => item.id !== offer.id) ?? null)
        onCreated(service)
      }
      onClose()
    } catch {
      setError(published ? t('publishPartial', { count: published }) : t('publishFailed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialogRef} className={`${styles.modal} ${styles.kufarDialog}`} aria-labelledby={headingId}
      onClick={event => event.stopPropagation()}
      onCancel={event => { event.preventDefault(); if (!closeDisabled) onBack() }}>
      <div className={styles.header}>
        <h2 className={styles.heading} id={headingId}>{t(isAi ? 'aiTitle' : 'kufarTitle')}</h2>
        <button type="button" className={styles.closeBtn} disabled={closeDisabled} onClick={onBack} aria-label={fields('close')}>
          <X size={16} aria-hidden />
        </button>
      </div>
      {offers === null ? (
        <form className={styles.form} id={formId} onSubmit={loadOffers}>
          <label className={styles.field}>
            {t(isAi ? 'textLabel' : 'urlLabel')}
            {isAi ? (
              <textarea className={styles.textarea} rows={8} required maxLength={8000}
                placeholder={t('textPlaceholder')} value={input}
                onChange={event => setInput(event.target.value)} disabled={busy} />
            ) : (
              <input className={styles.input} type="url" required maxLength={2000}
                placeholder="https://www.kufar.by/user/…" value={input}
                onChange={event => setInput(event.target.value)} disabled={busy} />
            )}
          </label>
          {isAi && <p className={styles.importHint}>{t('textHint')}</p>}
        </form>
      ) : (
        <form className={styles.form} id={formId} onSubmit={publishOffers}>
          {partial && <p>{t('partial')}</p>}
          {offers.length ? (
            <fieldset className={styles.kufarHours} disabled={busy}>
              <legend>{t('hours')}</legend>
              <label>{fields('timeFrom')} <input className={styles.input} type="time" required value={timeFrom} onChange={event => setTimeFrom(event.target.value)} /></label>
              <label>{fields('timeTo')} <input className={styles.input} type="time" required value={timeTo} onChange={event => setTimeTo(event.target.value)} /></label>
            </fieldset>
          ) : <p>{t('noOffers')}</p>}
          {isAi && offers.length > 0 && <p className={styles.importHint}>{t('reviewHint')}</p>}
          {offers.map(offer => {
            const category = categories.find(item => item.id === offer.categoryId)
            const sourcePhoto = offer.photoPath ? photoEndpoint(offer.photoPath) : null
            const photoUrl = offer.replacementPhoto === undefined
              ? (failedPhotos.includes(offer.id) ? null : sourcePhoto)
              : offer.replacementPhoto
            const editing = offer.id === editingId

            return (
              <article key={offer.id} className={styles.kufarOffer}>
                <div className={styles.kufarOfferHeader}>
                  <button type="button" className={styles.cancelBtn} disabled={busy} aria-expanded={editing}
                    onClick={() => setEditingId(editing ? null : offer.id)}>
                    {t(editing ? 'done' : 'edit')}
                  </button>
                  <button type="button" className={styles.closeBtn} disabled={busy}
                    aria-label={t('remove', { title: offer.title })}
                    onClick={() => setOffers(offers.filter(item => item.id !== offer.id))}>
                    <X size={16} aria-hidden />
                  </button>
                </div>
                {photoUrl && offer.replacementPhoto === undefined && (
                  <img hidden src={photoUrl} alt="" onError={() => setFailedPhotos(current => [...current, offer.id])} />
                )}
                <ServiceCard id={offer.id} title={offer.title || fields('previewTitle')} photoUrl={photoUrl}
                  duration={offer.duration} timeFrom={timeFrom} timeTo={timeTo}
                  isGroup={offer.isGroup} price={offer.price ?? 0} currency={offer.currency}
                  category={category ? { translations: [{ langCode: locale, name: category.name }] } : null} />
                {offer.needsPrice && <p>{t('confirmPrice')}</p>}
                {!photoUrl && sourcePhoto && offer.replacementPhoto === undefined && <p>{t('photoUnavailable')}</p>}
                {!editing && offer.description && <p className={styles.kufarDescription}>{offer.description}</p>}
                  <fieldset className={styles.kufarEdit} hidden={!editing} disabled={busy || !editing}>
                    <label className={styles.field}>{fields('titleLabel')}
                      <input className={styles.input} required maxLength={150} value={offer.title}
                        onChange={event => updateOffer(offer.id, { title: event.target.value })} />
                    </label>
                    <label className={styles.field}>{fields('descLabel')}
                      <textarea className={styles.textarea} rows={6} maxLength={320} value={offer.description}
                        onChange={event => updateOffer(offer.id, { description: event.target.value.split('\n').slice(0, 6).join('\n') })} />
                    </label>
                    <label className={styles.field}>{fields('categoryLabel')}
                      <select className={styles.input} value={offer.categoryId ?? ''}
                        onChange={event => updateOffer(offer.id, { categoryId: event.target.value || null })}>
                        <option value="">{fields('categoryPlaceholder')}</option>
                        {categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                      </select>
                    </label>
                    <label className={styles.field}>{fields('durationLabel')}
                      <input className={styles.input} type="number" min={15} max={180} required value={offer.duration || ''}
                        onChange={event => updateOffer(offer.id, { duration: Number(event.target.value) })} />
                    </label>
                    <label className={styles.field}>{fields('formatLabel')}
                      <select className={styles.input} value={String(offer.isGroup)}
                        onChange={event => updateOffer(offer.id, { isGroup: event.target.value === 'true' })}>
                        <option value="false">{fields('formatPersonal')}</option>
                        <option value="true">{fields('formatGroup')}</option>
                      </select>
                    </label>
                    <label className={styles.field}>{t('fixedPrice', { currency: offer.currency })}
                      <input className={styles.input} type="number" step="0.01" min="0.01" required
                        placeholder={offer.price === null ? undefined : String(offer.price)}
                        value={offer.needsPrice ? '' : offer.price ?? ''}
                        onChange={event => {
                          const price = event.currentTarget.valueAsNumber
                          updateOffer(offer.id, { price: Number.isFinite(price) ? price : null, needsPrice: false })
                        }} />
                    </label>
                    {isAi && (
                      <label className={styles.field}>{t('currency')}
                        <select className={styles.input} value={offer.currency}
                          onChange={event => updateOffer(offer.id, { currency: event.target.value })}>
                          {CURRENCIES.map(currency => <option key={currency.code} value={currency.code}>{currency.code}</option>)}
                        </select>
                      </label>
                    )}
                    <ServicePhotoPicker value={photoUrl} sourceUrl={offer.replacementPhoto === undefined ? sourcePhoto : null}
                      disabled={busy} onBusy={setBusy}
                      onChange={replacementPhoto => updateOffer(offer.id, { replacementPhoto })} />
                  </fieldset>
              </article>
            )
          })}
        </form>
      )}
      {error && <p className={styles.kufarError} role="alert">{error}</p>}
      <div className={styles.footer}>
        <button type="button" className={styles.cancelBtn} onClick={onBack} disabled={closeDisabled}>{t('back')}</button>
        <button type="submit" form={formId} className={styles.submitBtn}
          disabled={busy || (offers !== null && !offers.length)}>
          {busy ? t(offers === null ? (isAi ? 'drafting' : 'searching') : 'publishing')
            : offers === null ? t(isAi ? 'draft' : 'search') : t('publish', { count: offers.length })}
        </button>
      </div>
    </dialog>
  )
}

function photoEndpoint(path: string) {
  return `/api/services/import-kufar?photo=${encodeURIComponent(path)}`
}
