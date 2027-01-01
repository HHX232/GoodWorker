'use client'

import { covers, offerCopy, placeholder } from '@/widgets/ProfileB/offerCopy'
import { OfferCard } from '@/widgets/ProfileB/OfferCard'
import type { TutorDraft } from '@/shared/lib/tutorDraft'
import { Sparkles } from 'lucide-react'
import { CategorySelect } from '@/shared/ui/inputs/CategorySelect/CategorySelect'
import { ServiceCard } from '@/shared/ui/Service/ServiceCard/ServiceCard'
import { CURRENCIES, LOCALE_DEFAULT_CURRENCY } from '@/shared/utils/currencyConverter'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { ServicePhotoPicker } from './ServicePhotoPicker'
import { KufarImport } from './KufarImport'
import styles from './CreateServiceModal.module.scss'

interface CategoryOption {
  id: string
  slug: string
  name: string
  translations: { langCode: string; name: string }[]
}

interface EditServiceData {
  description?: string | null
  id: string
  title: string
  photoUrl: string | null
  duration: number
  timeFrom: string
  timeTo: string
  isGroup: boolean
  price: number
  currency?: string
  category?: { id?: string; translations: { langCode: string; name: string }[] } | null
}

interface Props {
  variantB?: boolean
  startImport?: boolean
  startPromo?: boolean
  open: boolean
  onClose: () => void
  teacherId: string
  onCreated: (service: unknown) => void
  initialStudentId?: string
  initialIsPersonal?: boolean
  editService?: EditServiceData
  tutorDraft?: TutorDraft
}

const DRAFT_CATEGORY_TIMEOUT_MS = 3000
const DURATION_VALUES = [30, 45, 60, 90, 120, 180]

const TIME_OPTIONS: string[] = []
for (let h = 0; h < 24; h++) {
  TIME_OPTIONS.push(`${String(h).padStart(2, '0')}:00`)
  TIME_OPTIONS.push(`${String(h).padStart(2, '0')}:30`)
}

function randomCode(len = 8): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

function TimeSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function outside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', outside)
    return () => document.removeEventListener('mousedown', outside)
  }, [])

  useEffect(() => {
    if (open && listRef.current) {
      const idx = TIME_OPTIONS.indexOf(value)
      if (idx !== -1) {
        const item = listRef.current.children[idx] as HTMLElement
        item?.scrollIntoView({ block: 'nearest' })
      }
    }
  }, [open, value])

  return (
    <div className={styles.timeSelect} ref={ref}>
      <button type="button" className={styles.timeBtn} onClick={() => setOpen(v => !v)}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
        </svg>
        {value}
        <svg width="11" height="11" viewBox="0 0 12 12" fill="none" className={`${styles.timeCaret} ${open ? styles.timeCaretOpen : ''}`}>
          <path d="M2 4L6 8L10 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <div className={styles.timeDropdown} ref={listRef}>
          {TIME_OPTIONS.map(opt => (
            <button
              key={opt}
              type="button"
              className={`${styles.timeOption} ${opt === value ? styles.timeOptionActive : ''}`}
              onClick={() => { onChange(opt); setOpen(false) }}
            >
              {opt}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function CreateServiceModal({ open, variantB, startImport, startPromo, onClose, teacherId, onCreated, initialStudentId, initialIsPersonal, editService, tutorDraft }: Props) {
  const locale = useLocale()
  const t = useTranslations('dashboard.createService')
  const label = offerCopy(locale)
  const dashboard = useTranslations('dashboard')
  const promoInput = useRef<HTMLInputElement>(null)
  const [illustration, setIllustration] = useState(() => editService ? placeholder(editService.id) : covers[Math.floor(Math.random() * covers.length)])
  const defaultCurrency = LOCALE_DEFAULT_CURRENCY[locale] ?? 'BYN'
  const isEditing = !!editService

  const serviceImport = useTranslations('serviceImport')
  const [importSource, setImportSource] = useState<'kufar' | 'ai' | null>(startImport ? 'kufar' : null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [chosenCategoryIds, setCategoryIds] = useState<string[]>()
  const [duration, setDuration] = useState(60)
  const [timeFrom, setTimeFrom] = useState('09:00')
  const [timeTo, setTimeTo] = useState('21:00')
  const [isGroup, setIsGroup] = useState(false)
  const [price, setPrice] = useState('')
  const [promoOpen, setPromoOpen] = useState(!!startPromo)
  const [promoCode, setPromoCode] = useState('')
  const [promoDiscount, setPromoDiscount] = useState('')
  const [promoLimit, setPromoLimit] = useState('')
  const [promoConditions, setPromoConditions] = useState('')
  const [loadedCategories, setCategories] = useState<CategoryOption[]>()
  const categories = loadedCategories ?? []
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [isPersonal, setIsPersonal] = useState(false)
  const [personalStudentId, setPersonalStudentId] = useState('')
  const [students, setStudents] = useState<{ id: string; name: string; avatarUrl: string | null }[]>([])
  const [studentsLoading, setStudentsLoading] = useState(false)
  const [currency, setCurrency] = useState(defaultCurrency)

  const draft = editService || initialIsPersonal || initialStudentId ? undefined : tutorDraft
  // A manual selection (including clearing it) takes precedence over late category data.
  const waitingForCategory = !!draft && !chosenCategoryIds && !loadedCategories
  const draftCategory = draft && categories.find(c => c.name.localeCompare(draft.subject, 'ru', { sensitivity: 'base' }) === 0)
  const categoryIds = chosenCategoryIds ?? (draftCategory ? [draftCategory.id] : [])

  const [photoBusy, setPhotoBusy] = useState(false)

  const image = photoUrl || (variantB ? illustration : null)
  useEffect(() => {
    if (open && startPromo) promoInput.current?.focus()
  }, [open, startPromo])
  // Body scroll lock
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden'
      return () => { document.body.style.overflow = '' }
    }
  }, [open])

  // Fetch categories for the preview card (slug/translations shape)
  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    // Category is optional. A stalled lookup must not keep the draft from being submitted.
    const timeout = draft ? window.setTimeout(() => {
      controller.abort()
      setCategories([])
    }, DRAFT_CATEGORY_TIMEOUT_MS) : undefined
    fetch('/api/categories', { signal: controller.signal })
      .then(r => r.json())
      .then((data: { id: string; slug: string; name: string; levelNumber: number }[]) => {
        const opts: CategoryOption[] = data
          .filter(c => c.levelNumber === 1)
          .map(c => ({
            id: c.id,
            slug: c.slug,
            name: c.name,
            translations: [{ langCode: 'ru', name: c.name }],
          }))
        if (!controller.signal.aborted) setCategories(opts)
      })
      .catch(() => { if (!controller.signal.aborted) setCategories([]) })
      .finally(() => window.clearTimeout(timeout))
    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [open, draft])

  // Reset on close; pre-fill when editing or when initialIsPersonal is set
  useEffect(() => {
    if (!open) {
      setImportSource(null)
      setTitle(''); setDescription(''); setPhotoUrl(null)
      setCategoryIds(undefined); setDuration(60)
      setTimeFrom('09:00'); setTimeTo('21:00')
      setIsGroup(false); setPrice('')
      setPromoOpen(false); setPromoCode(''); setPromoDiscount(''); setPromoLimit(''); setPromoConditions('')
      setError('')
      setIsPersonal(false); setPersonalStudentId(''); setStudents([])
      setCurrency(defaultCurrency)
    } else if (editService) {
      setTitle(editService.title)
      setDescription(editService.description ?? '')
      if (variantB && editService.photoUrl && covers.includes(editService.photoUrl)) setIllustration(editService.photoUrl)
      else setPhotoUrl(editService.photoUrl)
      setDuration(editService.duration)
      setTimeFrom(editService.timeFrom)
      setTimeTo(editService.timeTo)
      setIsGroup(editService.isGroup)
      setPrice(String(editService.price))
      setCurrency(editService.currency ?? defaultCurrency)
      const catId = editService.category?.id
      if (catId) setCategoryIds([catId])
    } else if (initialIsPersonal) {
      setIsPersonal(true)
      if (initialStudentId) setPersonalStudentId(initialStudentId)
      setStudentsLoading(true)
      fetch('/api/call/my-students')
        .then(r => r.json())
        .then(d => setStudents(d.students ?? []))
        .finally(() => setStudentsLoading(false))
    } else if (draft) {
      setTitle(draft.subject)
      setDuration(draft.duration)
      setPrice(String(draft.price))
      setCurrency('BYN')
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  if (!open) return null

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (photoBusy || waitingForCategory) return
    if (!title.trim()) { setError(t('errorTitle')); return }
    if (variantB && timeTo <= timeFrom) { setError(label('invalidTime')); return }
    if (isPersonal && !personalStudentId) { setError(t('selectStudent')); return }
    if (promoOpen && (promoCode || promoDiscount) && (!promoCode.trim() || !(Number(promoDiscount) >= 1 && Number(promoDiscount) <= 100))) { setError(label('promoError')); return }
    if (!price || Number(price) <= 0) { setError(t('errorPrice')); return }

    setSubmitting(true)
    setError('')
    const tid = toast.loading(isEditing ? t('saving') : t('creating'))
    try {
      const body: Record<string, unknown> = {
        title: title.trim(),
        description: description.trim() || (variantB ? null : undefined),
        photoUrl: image,
        categoryId: categoryIds[0] || (variantB ? null : undefined),
        duration,
        timeFrom,
        timeTo,
        isGroup,
        price: Number(price),
        currency,
      }
      if (promoOpen && promoCode.trim() && promoDiscount) {
        body.promoCode = {
          code: promoCode.trim().toUpperCase(),
          discount: Number(promoDiscount),
          usageLimit: promoLimit ? Number(promoLimit) : undefined,
          conditions: promoConditions.trim() || undefined,
        }
      }
      if (isPersonal && personalStudentId) {
        body.isPersonal = true
        body.targetStudentId = personalStudentId
      }
      const res = await fetch(isEditing ? `/api/services/${editService!.id}` : '/api/services', {
        method: isEditing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Expected-Teacher': teacherId },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) {
        const msg = data.error === 'promoExists' ? label('promoExists') : (data.error ?? t('errorCreate'))
        setError(msg)
        toast.error(msg, { id: tid })
        return
      }
      toast.success(isEditing ? dashboard('saveSuccessShort') : t('created'), { id: tid })
      onCreated(data.service)
      onClose()
    } catch {
      setError(t('errorNetwork'))
      toast.error(t('errorNetwork'), { id: tid })
    } finally {
      setSubmitting(false)
    }
  }

  function formatDuration(mins: number): string {
    if (mins < 60) return `${mins} ${t('minUnit')}`
    const h = mins / 60
    return `${h} ${t('hourUnit')}`
  }

  const selectedCategory = categories.find(c => c.id === categoryIds[0]) ?? null

  return (
    <div className={styles.overlay} onClick={importSource || submitting || photoBusy ? undefined : onClose}>
      <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="create-service-title" onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className={styles.header}>
          <h2 className={styles.heading} id="create-service-title">{variantB ? label(isEditing ? 'edit' : 'add') : t('heading')}</h2>
          <button className={styles.closeBtn} onClick={onClose} aria-label={t('close')}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className={styles.body}>
          {/* ── LEFT: Form ── */}
          <form className={styles.form} onSubmit={handleSubmit} id="service-form">
            {!isEditing && !initialIsPersonal && !initialStudentId && !isPersonal && (
              <div className={styles.importActions}>
                <button type="button" className={`${styles.cancelBtn} ${styles.kufarButton}`}
                  onClick={() => setImportSource('kufar')}>
                  <img src="/kufar.svg" width={20} height={20} alt="" />
                  Kufar
                </button>
                <button type="button" className={`${styles.cancelBtn} ${styles.aiImportButton}`}
                  onClick={() => setImportSource('ai')}>
                  <Sparkles size={16} aria-hidden />
                  {serviceImport('action')}
                </button>
              </div>
            )}

            <div className={styles.field}>
              <span className={styles.label}>{t('photoLabel')}</span>
              {variantB && <>
                <small className={styles.sampleHint}>{label('gallery')}</small>
                <div className={styles.samples}>
                  {covers.map((src,i) => <button key={src} type="button" disabled={photoBusy || submitting}
                    aria-pressed={src === image} aria-label={label('cover') + ' ' + (i + 1)}
                    onClick={()=>{setPhotoUrl(null); setIllustration(src)}}>
                    <img alt="" src={src}/>
                  </button>)}
                </div>
              </>}
              <ServicePhotoPicker value={photoUrl} onChange={setPhotoUrl} disabled={submitting} onBusy={setPhotoBusy} />
            </div>

            {/* Title */}
            <div className={styles.field}>
              <label className={styles.label}>{t('titleLabel')}</label>
              <input
                className={styles.input}
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder={t('titlePlaceholder')}
                maxLength={120}
              />
            </div>

            {/* Description */}
            <div className={styles.field}>
              <label className={styles.label}>{t('descLabel')}</label>
              <textarea
                className={styles.textarea}
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder={t('descPlaceholder')}
                rows={3}
                maxLength={500}
              />
            </div>

            {/* Category — reuse existing CategorySelect */}
            <div className={styles.field}>
              <label className={styles.label}>{t('categoryLabel')}</label>
              <CategorySelect
                canSelectMany={false}
                maxLevel={1}
                value={categoryIds}
                onChange={setCategoryIds}
                placeholder={t('categoryPlaceholder')}
              />
            </div>

            {/* Duration */}
            <div className={styles.field}>
              <label className={styles.label}>{t('durationLabel')}</label>
              <div className={styles.durationGroup}>
                {DURATION_VALUES.map(v => (
                  <button
                    key={v}
                    type="button"
                    className={`${styles.durationBtn} ${duration === v ? styles.durationBtnActive : ''}`}
                    onClick={() => setDuration(v)}
                  >
                    {formatDuration(v)}
                  </button>
                ))}
              </div>
            </div>

            {/* Time range */}
            <div className={styles.field}>
              <label className={styles.label}>{t('timeRangeLabel')}</label>
              <div className={styles.timeRow}>
                <span className={styles.timeRowLabel}>{t('timeFrom')}</span>
                <TimeSelect value={timeFrom} onChange={setTimeFrom} />
                <span className={styles.timeRowLabel}>{t('timeTo')}</span>
                <TimeSelect value={timeTo} onChange={setTimeTo} />
              </div>
            </div>

            {/* Type toggle */}
            <div className={styles.field}>
              <label className={styles.label}>{t('formatLabel')}</label>
              <div className={styles.toggle}>
                <button type="button" className={`${styles.toggleBtn} ${!isGroup ? styles.toggleActive : ''}`} onClick={() => setIsGroup(false)}>
                  {t('formatPersonal')}
                </button>
                <button type="button" className={`${styles.toggleBtn} ${isGroup ? styles.toggleActive : ''}`} onClick={() => setIsGroup(true)}>
                  {t('formatGroup')}
                </button>
              </div>
            </div>

            {/* Price */}
            <div className={styles.field}>
              <label className={styles.label}>{t('priceLabel')}</label>
              <div className={styles.priceWrap}>
                <input
                  className={styles.input}
                  type="number"
                  min={0.01}
                  step={0.01}
                  value={price}
                  onChange={e => setPrice(e.target.value)}
                  placeholder="0"
                />
                <select
                  aria-label={serviceImport('currency')}
                  className={styles.currencySelect}
                  value={currency}
                  onChange={e => setCurrency(e.target.value)}
                >
                  {['BYN','RUB','USD','EUR','UAH','GBP','KZT','UZS'].map(code => {
                    const info = CURRENCIES.find(c => c.code === code)
                    return <option key={code} value={code}>{info?.symbol ?? code} {code}</option>
                  })}
                </select>
              </div>
            </div>

            {/* Personal service */}
            {!isEditing && <div className={styles.personalSection}>
              <label className={styles.personalToggle}>
                <input
                  type="checkbox"
                  checked={isPersonal}
                  onChange={e => {
                    setIsPersonal(e.target.checked)
                    if (e.target.checked && students.length === 0) {
                      setStudentsLoading(true)
                      fetch('/api/call/my-students')
                        .then(r => r.json())
                        .then(d => setStudents(d.students ?? []))
                        .finally(() => setStudentsLoading(false))
                    }
                  }}
                />
                {t('personalLabel')}
              </label>
              {isPersonal && (
                <div className={styles.studentPicker}>
                  {studentsLoading ? (
                    <span>{t('loadingStudents')}</span>
                  ) : students.length === 0 ? (
                    <span style={{ fontSize: 12, color: '#bbb' }}>{t('noStudents')}</span>
                  ) : (
                    <select
                      className={styles.input}
                      aria-label={t('selectStudent')}
                      value={personalStudentId}
                      onChange={e => setPersonalStudentId(e.target.value)}
                    >
                      <option value="">{t('selectStudent')}</option>
                      {students.map(s => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  )}
                </div>
              )}
            </div>}

            {/* Promo code */}
            <div className={styles.promoSection}>
              <button type="button" className={styles.promoToggle} onClick={() => setPromoOpen(v => !v)}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  {promoOpen ? <polyline points="18 15 12 9 6 15" /> : <polyline points="6 9 12 15 18 9" />}
                </svg>
                {promoOpen ? t('promoHide') : t('promoAdd')}
              </button>
              {promoOpen && (
                <div className={styles.promoFields}>
                  <div className={styles.row}>
                    <div className={styles.field} style={{ flex: 2 }}>
                      <label className={styles.label}>{t('promoCode')}</label>
                      <div className={styles.promoCodeRow}>
                        <input
                          className={styles.input}
                          type="text"
                          ref={promoInput}
                          value={promoCode}
                          onChange={e => setPromoCode(e.target.value.toUpperCase())}
                          placeholder="SUMMER20"
                          maxLength={20}
                        />
                        <button type="button" className={styles.genBtn} onClick={() => setPromoCode(randomCode())} title={t('promoGenerate')}>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                            <polyline points="23 4 23 10 17 10" />
                            <path d="M20.49 15a9 9 0 11-2.12-9.36L23 10" />
                          </svg>
                        </button>
                      </div>
                    </div>
                    <div className={styles.field}>
                      <label className={styles.label}>{t('promoDiscount')}</label>
                      <input className={styles.input} type="number" min={1} max={100} value={promoDiscount} onChange={e => setPromoDiscount(e.target.value)} placeholder="10" />
                    </div>
                    <div className={styles.field}>
                      <label className={styles.label}>{t('promoLimit')}</label>
                      <input className={styles.input} type="number" min={1} value={promoLimit} onChange={e => setPromoLimit(e.target.value)} placeholder="∞" />
                    </div>
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label}>{t('promoConditions')} <span style={{ fontWeight: 400, color: '#bbb' }}>{t('promoConditionsHint')}</span></label>
                    <input
                      className={styles.input}
                      type="text"
                      value={promoConditions}
                      onChange={e => setPromoConditions(e.target.value)}
                      placeholder={t('promoConditionsPlaceholder')}
                      maxLength={200}
                    />
                  </div>
                </div>
              )}
            </div>


          </form>

          {/* ── RIGHT: Live preview ── */}
          <div className={styles.preview}>
            <div className={styles.previewLabel}>{t('preview')}</div>
            <div className={styles.previewCard}>
              {variantB ? <OfferCard owner service={{id:'preview', title:title || t('previewTitle'), photoUrl:image,
                description, duration, timeFrom, timeTo, isGroup, price:Number(price) || 0, currency, category:selectedCategory}} /> :
              <ServiceCard
                id="preview"
                title={title || t('previewTitle')}
                photoUrl={photoUrl}
                duration={duration}
                timeFrom={timeFrom}
                timeTo={timeTo}
                isGroup={isGroup}
                price={Number(price) || 0}
                category={selectedCategory ?? null}
                locale={locale}
                currency={currency}
              />}
            </div>
          </div>
        </div>

        {/* Footer */}
        {error && <div className={styles.error} role="alert">{error}</div>}
        <div className={styles.footer}>
          <button type="button" className={styles.cancelBtn} onClick={onClose} disabled={submitting}>{t('cancel')}</button>
          <button type="submit" form="service-form" className={styles.submitBtn} disabled={submitting || photoBusy || waitingForCategory}>
            {submitting ? t('saving') : isEditing ? t('save') : variantB ? label('add') : t('create')}
          </button>
        </div>
      </div>
      {importSource && (
        <KufarImport source={importSource} categories={categories} onBack={() => setImportSource(null)}
          onCreated={onCreated} onClose={onClose} />
      )}
    </div>
  )
}
