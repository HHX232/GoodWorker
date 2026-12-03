'use client'

import { X } from 'lucide-react'
import { ServiceCard } from '@/shared/ui/Service/ServiceCard/ServiceCard'
import { useEffect, useRef, useState } from 'react'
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
  currency: 'BYN'
  timeFrom: string
  timeTo: string
}

const errors: Record<string, string> = {
  invalidUrl: 'Вставьте публичную ссылку на профиль Куфара.',
  unavailable: 'Импорт временно недоступен.',
  rateLimited: 'Слишком много попыток. Попробуйте позже.',
  failed: 'Не удалось прочитать объявления с Куфара. Попробуйте ещё раз.',
}

export function KufarImport({ categories, onBack, onCreated, onClose }: {
  categories: { id: string; name: string }[]
  onBack: () => void
  onCreated: (service: unknown) => void
  onClose: () => void
}) {
  const [url, setUrl] = useState('')
  const [offers, setOffers] = useState<Offer[] | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [failedPhotos, setFailedPhotos] = useState<string[]>([])
  const [partial, setPartial] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [timeFrom, setTimeFrom] = useState('09:00')
  const [timeTo, setTimeTo] = useState('21:00')

  const dialogRef = useRef<HTMLDialogElement>(null)
  const uploadedPhotos = useRef(new Map<string, string>())

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  async function loadOffers(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/services/import-kufar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      })
      const data = await response.json()
      if (!response.ok) {
        setError(errors[data.error] ?? errors.failed)
        return
      }
      setOffers(data.offers)
      setPartial(data.partial)
      setTimeFrom(data.offers[0]?.timeFrom ?? '09:00')
      setTimeTo(data.offers[0]?.timeTo ?? '21:00')
    } catch {
      setError(errors.failed)
    } finally {
      setBusy(false)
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
      setError('Проверьте название, длительность и фиксированную цену.')
      return
    }
    if (timeFrom >= timeTo) {
      setError('Время окончания должно быть позже времени начала.')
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
            setError(`Не удалось скачать фото для «${offer.title}». Замените фото или опубликуйте карточку без него.`)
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
      setError(published
        ? `Опубликовано: ${published}. Остальные предложения можно отправить повторно.`
        : 'Не удалось опубликовать предложения. Попробуйте ещё раз.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialogRef} className={`${styles.modal} ${styles.kufarDialog}`} aria-labelledby="kufar-heading"
      onClick={event => event.stopPropagation()}
      onCancel={event => { event.preventDefault(); if (!busy) onBack() }}>
      <div className={styles.header}>
        <h2 className={styles.heading} id="kufar-heading">Импорт с Куфара</h2>
        <button type="button" className={styles.closeBtn} disabled={busy} onClick={onBack} aria-label="Закрыть">
          <X size={16} aria-hidden />
        </button>
      </div>
      {offers === null ? (
        <form className={styles.form} id="kufar-import-form" onSubmit={loadOffers}>
          <label className={styles.field}>
            Вставьте ссылку на ваш публичный профиль Куфара
            <input className={styles.input} type="url" required maxLength={2000}
              placeholder="https://www.kufar.by/user/…" value={url}
              onChange={event => setUrl(event.target.value)} disabled={busy} />
          </label>
        </form>
      ) : (
        <form className={styles.form} id="kufar-import-form" onSubmit={publishOffers}>
          {partial && <p>Показаны объявления, которые удалось прочитать на первой странице (до 20).</p>}
          {offers.length ? (
            <fieldset className={styles.kufarHours} disabled={busy}>
              <legend>Часы доступности для всех предложений</legend>
              <label>С <input className={styles.input} type="time" required value={timeFrom} onChange={event => setTimeFrom(event.target.value)} /></label>
              <label>До <input className={styles.input} type="time" required value={timeTo} onChange={event => setTimeTo(event.target.value)} /></label>
            </fieldset>
          ) : <p>Нет предложений для публикации.</p>}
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
                    {editing ? 'Готово' : 'Редактировать'}
                  </button>
                  <button type="button" className={styles.closeBtn} disabled={busy}
                    aria-label={`Убрать «${offer.title}»`}
                    onClick={() => setOffers(offers.filter(item => item.id !== offer.id))}>
                    <X size={16} aria-hidden />
                  </button>
                </div>
                {photoUrl && offer.replacementPhoto === undefined && (
                  <img hidden src={photoUrl} alt="" onError={() => setFailedPhotos(current => [...current, offer.id])} />
                )}
                <ServiceCard id={offer.id} title={offer.title || 'Без названия'} photoUrl={photoUrl}
                  duration={offer.duration} timeFrom={timeFrom} timeTo={timeTo}
                  isGroup={offer.isGroup} price={offer.price ?? 0} currency={offer.currency}
                  category={category ? { translations: [{ langCode: 'ru', name: category.name }] } : null} />
                {offer.needsPrice && <p>Подтвердите фиксированную цену перед публикацией.</p>}
                {!photoUrl && sourcePhoto && offer.replacementPhoto === undefined && <p>Фото недоступно. Его можно заменить.</p>}
                {!editing && offer.description && <p className={styles.kufarDescription}>{offer.description}</p>}
                  <fieldset className={styles.kufarEdit} hidden={!editing} disabled={busy || !editing}>
                    <label className={styles.field}>Название
                      <input className={styles.input} required maxLength={150} value={offer.title}
                        onChange={event => updateOffer(offer.id, { title: event.target.value })} />
                    </label>
                    <label className={styles.field}>Описание
                      <textarea className={styles.textarea} rows={6} maxLength={320} value={offer.description}
                        onChange={event => updateOffer(offer.id, { description: event.target.value.split('\n').slice(0, 6).join('\n') })} />
                    </label>
                    <label className={styles.field}>Предмет
                      <select className={styles.input} value={offer.categoryId ?? ''}
                        onChange={event => updateOffer(offer.id, { categoryId: event.target.value || null })}>
                        <option value="">Не указан</option>
                        {categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                      </select>
                    </label>
                    <label className={styles.field}>Длительность, мин
                      <input className={styles.input} type="number" min={15} max={180} required value={offer.duration || ''}
                        onChange={event => updateOffer(offer.id, { duration: Number(event.target.value) })} />
                    </label>
                    <label className={styles.field}>Формат
                      <select className={styles.input} value={String(offer.isGroup)}
                        onChange={event => updateOffer(offer.id, { isGroup: event.target.value === 'true' })}>
                        <option value="false">Индивидуальное</option>
                        <option value="true">Групповое</option>
                      </select>
                    </label>
                    <label className={styles.field}>Фиксированная цена, BYN
                      <input className={styles.input} type="number" step="0.01" min="0.01" required
                        placeholder={offer.price === null ? undefined : String(offer.price)}
                        value={offer.needsPrice ? '' : offer.price ?? ''}
                        onChange={event => {
                          const price = event.currentTarget.valueAsNumber
                          updateOffer(offer.id, { price: Number.isFinite(price) ? price : null, needsPrice: false })
                        }} />
                    </label>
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
        <button type="button" className={styles.cancelBtn} onClick={onBack} disabled={busy}>Назад</button>
        <button type="submit" form="kufar-import-form" className={styles.submitBtn}
          disabled={busy || (offers !== null && !offers.length)}>
          {busy ? (offers === null ? 'Проверяем объявления…' : 'Публикуем…')
            : offers === null ? 'Найти предложения' : `Опубликовать (${offers.length})`}
        </button>
      </div>
    </dialog>
  )
}

function photoEndpoint(path: string) {
  return `/api/services/import-kufar?photo=${encodeURIComponent(path)}`
}
