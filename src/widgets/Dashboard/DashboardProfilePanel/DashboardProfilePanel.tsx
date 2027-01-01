'use client'

import { ProfileAvatar } from '@/shared/ui/ProfileAvatar/ProfileAvatar'
import { profileEmail } from '@/shared/lib/profileEmail'
import Link from 'next/link'
import { BookOpen, Check, ChevronDown, Globe } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { RefObject, useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CreateImagesInput } from '@/shared/ui/inputs/CreateImagesInput/CreateImagesInput'
import { VerifiedBadge } from '@/shared/ui/VerifiedBadge/VerifiedBadge'
import ModalWindowDefault from '@/shared/ui/Modals/ModalWindowDefault/ModalWindowDefault'
import { TEACHER_LANGUAGES } from '@/shared/ui/inputs/LanguageSelect/LanguageSelect'
import { CategorySelect, useCategories } from '@/shared/ui/inputs/CategorySelect/CategorySelect'
import styles from './DashboardProfilePanel.module.scss'
import { signOut } from 'next-auth/react'
import { toast } from 'sonner'
import { uploadFile } from '@/shared/lib/uploadFile'

const TG_MODAL_KEY = 'tg_welcome_shown'

// ─── Telegram SVG ─────────────────────────────────────────

function TelegramIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M21.997 12C21.997 17.5228 17.5198 22 11.997 22C6.47415 22 1.99699 17.5228 1.99699 12C1.99699 6.47715 6.47415 2 11.997 2C17.5198 2 21.997 6.47715 21.997 12ZM12.3553 9.38244C11.3827 9.787 9.43876 10.6243 6.52356 11.8944C6.05018 12.0827 5.8022 12.2669 5.77962 12.4469C5.74147 12.7513 6.12258 12.8711 6.64155 13.0343C6.71214 13.0565 6.78528 13.0795 6.86026 13.1038C7.37085 13.2698 8.05767 13.464 8.41472 13.4717C8.7386 13.4787 9.10009 13.3452 9.49918 13.0711C12.2229 11.2325 13.629 10.3032 13.7172 10.2831C13.7795 10.269 13.8658 10.2512 13.9243 10.3032C13.9828 10.3552 13.977 10.4536 13.9708 10.48C13.9331 10.641 12.4371 12.0318 11.6629 12.7515C11.4216 12.9759 11.2504 13.135 11.2154 13.1714C11.137 13.2528 11.0571 13.3298 10.9803 13.4038C10.506 13.8611 10.1502 14.204 11 14.764C11.4083 15.0331 11.7351 15.2556 12.0611 15.4776C12.4171 15.7201 12.7722 15.9619 13.2317 16.2631C13.3487 16.3398 13.4605 16.4195 13.5694 16.4971C13.9837 16.7925 14.3559 17.0579 14.8158 17.0155C15.083 16.991 15.359 16.7397 15.4992 15.9903C15.8305 14.2193 16.4817 10.382 16.6322 8.80081C16.6454 8.66228 16.6288 8.48498 16.6154 8.40715C16.6021 8.32932 16.5743 8.21842 16.4731 8.13633C16.3533 8.03911 16.1683 8.01861 16.0856 8.02C15.7095 8.0267 15.1324 8.22735 12.3553 9.38244Z"
        stroke="currentColor"
        strokeLinejoin="round"
      />
    </svg>
  )
}

// ─── TelegramSection ──────────────────────────────────────

export function TelegramSection({ showWelcome, onWelcomeClose }: { showWelcome: boolean; onWelcomeClose: () => void }) {
  const t = useTranslations('dashboard')
  const [connected, setConnected] = useState<boolean | null>(null)
  const [linking, setLinking] = useState(false)
  const [unlinking, setUnlinking] = useState(false)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const checkStatus = useCallback(async () => {
    try {
      const r = await fetch('/api/telegram/link-token', { cache: 'no-store' })
      if (!r.ok) return false
      const d = await r.json()
      setConnected(!!d.connected)
      return !!d.connected
    } catch {
      return false
    }
  }, [])

  const startLinkFlow = useCallback(async () => {
    setLinking(true)
    // Open the tab synchronously (inside the click's user-activation window) —
    // opening it after the await below gets silently blocked by popup blockers
    // in Safari/Chrome, which is why the button used to appear to do nothing.
    const newTab = window.open('', '_blank')
    try {
      const res = await fetch('/api/telegram/link-token', { method: 'POST' })
      const data = await res.json()
      if (data.deepLink) {
        if (newTab) newTab.location.href = data.deepLink
        else window.open(data.deepLink, '_blank')
        pollRef.current = setInterval(async () => {
          const ok = await checkStatus()
          if (ok) { clearInterval(pollRef.current!); toast.success(t('tgLinked')) }
        }, 3000)
        setTimeout(() => { if (pollRef.current) clearInterval(pollRef.current) }, 120_000)
      } else {
        newTab?.close()
        toast.error(t('tgLinkError'))
      }
    } catch {
      newTab?.close()
      toast.error(t('tgLinkError'))
    } finally {
      setLinking(false)
    }
  }, [checkStatus, t])

  useEffect(() => {
    checkStatus()
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, [checkStatus])

  const handleUnlink = async () => {
    setUnlinking(true)
    try {
      await fetch('/api/telegram/link-token', { method: 'DELETE' })
      setConnected(false)
      toast.success(t('tgUnlinked'))
    } catch {
      toast.error(t('tgUnlinkError'))
    } finally {
      setUnlinking(false)
    }
  }

  return (
    <div className={`${styles.section} ${styles.telegramSection}`} id="dashboard-telegram">
      <div className={styles.sectionLabel}>{t('tgSection')}</div>
      <div className={styles.tgRow}>
        <div className={styles.tgLeft}>
          <span className={styles.tgIconWrap}><TelegramIcon size={15} /></span>
          <div className={styles.tgInfo}>
            <span className={styles.tgTitle}>Telegram</span>
            <span className={styles.tgStatus}>
              {connected === null ? t('tgChecking') : connected ? t('tgConnected') : t('tgNotConnected')}
            </span>
          </div>
        </div>
        {connected === false && (
          <button className={styles.tgLinkBtn} onClick={startLinkFlow} disabled={linking}>
            {linking ? t('tgLinking') : t('tgLink')}
          </button>
        )}
        {connected === true && (
          <button className={styles.tgUnlinkBtn} onClick={handleUnlink} disabled={unlinking}>
            {t('tgUnlink')}
          </button>
        )}
      </div>
      {showWelcome && connected === false && <TelegramWelcomeModal onClose={onWelcomeClose} onLink={startLinkFlow} />}
    </div>
  )
}

// ─── TelegramWelcomeModal ─────────────────────────────────

function TelegramWelcomeModal({ onClose, onLink }: { onClose: () => void; onLink: () => void }) {
  const t = useTranslations('dashboard')
  const titleId = useId()

  const handleLink = () => {
    onLink()
    onClose()
  }

  return createPortal(
    <div className={styles.tgModalOverlay} onClick={onClose}>
      <div className={styles.tgModal} role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={e => e.stopPropagation()}>
        <button className={styles.tgModalClose} onClick={onClose} aria-label="close">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
        <div className={styles.tgModalIcon}>
          <TelegramIcon size={32} />
        </div>
        <h3 id={titleId} className={styles.tgModalTitle}>{t('tgWelcomeTitle')}</h3>
        <p className={styles.tgModalDesc}>{t('tgWelcomeDesc')}</p>
        <button className={styles.tgModalBtn} onClick={handleLink}>
          <TelegramIcon size={15} />
          {t('tgWelcomeAction')}
        </button>
        <button className={styles.tgModalSkip} onClick={onClose}>{t('tgWelcomeSkip')}</button>
      </div>
    </div>,
    document.body
  )
}

// ─── PromoCodeSection ─────────────────────────────────────

export function PromoCodeSection() {
  const t = useTranslations('dashboard')
  const [code, setCode] = useState('')
  const [applying, setApplying] = useState(false)

  const handleApply = async () => {
    const trimmed = code.trim().toUpperCase()
    if (!trimmed) return
    setApplying(true)
    try {
      const res = await fetch('/api/activate-promocode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: trimmed }),
      })
      const data = await res.json()
      if (!res.ok) {
        const msgMap: Record<string, string> = {
          INVALID_PROMO: t('promoInvalid'),
          PROMO_EXPIRED: t('promoExpired'),
          PROMO_EXHAUSTED: t('promoExhausted'),
          ALREADY_USED: t('promoAlreadyUsed'),
        }
        toast.error(msgMap[data.error] ?? t('promoNetworkError'))
      } else {
        const until = new Date(data.vipUntil).toLocaleDateString()
        toast.success(t('promoSuccess', { date: until }))
        setCode('')
      }
    } catch {
      toast.error(t('promoNetworkError'))
    } finally {
      setApplying(false)
    }
  }

  return (
    <>
      <div className={styles.divider} />
      <div className={styles.section} id="dashboard-promo">
        <div className={styles.sectionLabel}>{t('promoSection')}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <input
            className={styles.input}
            type="text"
            value={code}
            onChange={e => setCode(e.target.value.toUpperCase())}
            placeholder={t('promoInputPlaceholder')}
            maxLength={32}
            onKeyDown={e => e.key === 'Enter' && handleApply()}
          />
          <button
            className={styles.saveBtn}
            onClick={handleApply}
            disabled={applying || !code.trim()}
          >
            {applying ? t('promoApplying') : t('promoApplyBtn')}
          </button>
        </div>
      </div>
    </>
  )
}

// ─── ExpItem type ─────────────────────────────────────────

interface ExpItem {
  id: string
  title: string
  organization: string | null
  yearFrom: number
  yearTo: number | null
  description: string | null
  documentUrls: string[]
  verifiedAt: string | null
}

// ─── ExperienceSection ────────────────────────────────────

export function ExperienceSection() {
  const t = useTranslations('dashboard')
  const [items, setItems] = useState<ExpItem[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ title: '', organization: '', yearFrom: '', yearTo: '', description: '' })

  // per-item edit state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState({ title: '', organization: '', yearFrom: '', yearTo: '', description: '' })
  const [savingEditId, setSavingEditId] = useState<string | null>(null)
  const [savingPhotoId, setSavingPhotoId] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/teacher/experience')
      .then(r => r.json())
      .then(d => { if (d.experiences) setItems(d.experiences) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const handleAdd = async () => {
    if (!form.title || !form.yearFrom) return
    setSaving(true)
    try {
      const res = await fetch('/api/teacher/experience', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, yearFrom: Number(form.yearFrom), yearTo: form.yearTo ? Number(form.yearTo) : null }),
      })
      const d = await res.json()
      if (d.experience) { setItems(p => [d.experience, ...p]); setShowForm(false); setForm({ title: '', organization: '', yearFrom: '', yearTo: '', description: '' }) }
    } finally { setSaving(false) }
  }

  const handleDelete = async (id: string) => {
    await fetch(`/api/teacher/experience/${id}`, { method: 'DELETE' })
    setItems(p => p.filter(e => e.id !== id))
    if (editingId === id) setEditingId(null)
  }

  const startEdit = (item: ExpItem) => {
    setEditingId(item.id)
    setEditForm({
      title: item.title,
      organization: item.organization ?? '',
      yearFrom: String(item.yearFrom),
      yearTo: item.yearTo ? String(item.yearTo) : '',
      description: item.description ?? '',
    })
  }

  const handleSaveEdit = async (id: string) => {
    if (!editForm.title || !editForm.yearFrom) return
    setSavingEditId(id)
    try {
      const resp = await fetch(`/api/teacher/experience/${id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editForm.title,
          organization: editForm.organization || null,
          yearFrom: Number(editForm.yearFrom),
          yearTo: editForm.yearTo ? Number(editForm.yearTo) : null,
          description: editForm.description || null,
        }),
      })
      const d = await resp.json()
      if (d.experience) {
        setItems(p => p.map(i => i.id === id ? d.experience : i))
        setEditingId(null)
      }
    } finally { setSavingEditId(null) }
  }

  const handleExpFiles = async (id: string, files: File[], existingUrls: string[]) => {
    if (!files.length) return
    setSavingPhotoId(id)
    try {
      const newUrls = await Promise.all(files.map((f) => uploadFile(f, 'experience-docs')))
      const merged = [...existingUrls, ...newUrls]
      const resp = await fetch(`/api/teacher/experience/${id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentUrls: merged }),
      })
      const d = await resp.json()
      if (d.experience) setItems(p => p.map(i => i.id === id ? d.experience : i))
    } finally { setSavingPhotoId(null) }
  }

  const handleExpImagesChange = async (id: string, remainingUrls: string[]) => {
    setSavingPhotoId(id)
    try {
      const resp = await fetch(`/api/teacher/experience/${id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentUrls: remainingUrls }),
      })
      const d = await resp.json()
      if (d.experience) setItems(p => p.map(i => i.id === id ? d.experience : i))
    } finally { setSavingPhotoId(null) }
  }

  if (loading) return null
  return (
    <>
      <div className={styles.divider} />
      <div className={styles.section}>
        <div className={styles.expHeader}>
          <div className={styles.sectionLabel}>{t('expSection')}</div>
          <button className={styles.expAddBtn} onClick={() => setShowForm(p => !p)}>{showForm ? t('expCancel') : t('expAdd')}</button>
        </div>
        {showForm && (
          <div className={styles.expForm}>
            <input className={styles.input} placeholder={t('expPositionPlaceholder')} value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} />
            <input className={styles.input} placeholder={t('expOrgPlaceholder')} value={form.organization} onChange={e => setForm(p => ({ ...p, organization: e.target.value }))} />
            <div className={styles.expYears}>
              <input className={styles.input} type="number" placeholder={t('expYearFromPlaceholder')} value={form.yearFrom} onChange={e => setForm(p => ({ ...p, yearFrom: e.target.value }))} />
              <input className={styles.input} type="number" placeholder={t('expYearToPlaceholder')} value={form.yearTo} onChange={e => setForm(p => ({ ...p, yearTo: e.target.value }))} />
            </div>
            <textarea className={styles.expTextarea} placeholder={t('expDescPlaceholder')} rows={2} value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} />
            <button className={styles.saveBtn} onClick={handleAdd} disabled={saving || !form.title || !form.yearFrom}>{saving ? t('expSaving') : t('expSave')}</button>
          </div>
        )}
        {items.length === 0 && !showForm && <p className={styles.expEmpty}>{t('expEmpty')}</p>}
        <div className={styles.expList}>
          {items.map(item => (
            <div key={item.id} className={styles.expItem}>
              {editingId === item.id ? (
                <div className={styles.expForm}>
                  <input className={styles.input} placeholder={t('expPositionPlaceholder')} value={editForm.title} onChange={e => setEditForm(p => ({ ...p, title: e.target.value }))} />
                  <input className={styles.input} placeholder={t('expOrgPlaceholder')} value={editForm.organization} onChange={e => setEditForm(p => ({ ...p, organization: e.target.value }))} />
                  <div className={styles.expYears}>
                    <input className={styles.input} type="number" placeholder={t('expYearFromPlaceholder')} value={editForm.yearFrom} onChange={e => setEditForm(p => ({ ...p, yearFrom: e.target.value }))} />
                    <input className={styles.input} type="number" placeholder={t('expYearToPlaceholder')} value={editForm.yearTo} onChange={e => setEditForm(p => ({ ...p, yearTo: e.target.value }))} />
                  </div>
                  <textarea className={styles.expTextarea} placeholder={t('expDescPlaceholder')} rows={2} value={editForm.description} onChange={e => setEditForm(p => ({ ...p, description: e.target.value }))} />
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button className={styles.saveBtn} onClick={() => handleSaveEdit(item.id)} disabled={savingEditId === item.id || !editForm.title || !editForm.yearFrom}>
                      {savingEditId === item.id ? t('expSaving') : t('expSave')}
                    </button>
                    <button className={styles.expAddBtn} onClick={() => setEditingId(null)}>{t('expCancel')}</button>
                  </div>
                </div>
              ) : (
                <>
                  <div className={styles.expItemTop}>
                    <div className={styles.expItemInfo}>
                      <span className={styles.expTitle}>{item.title}</span>
                      {item.organization && <span className={styles.expOrg}>{item.organization}</span>}
                      <span className={styles.expYearsLabel}>{item.yearFrom}–{item.yearTo ?? t('expPresent')}</span>
                    </div>
                    <div className={styles.expItemActions}>
                      {item.verifiedAt && (
                        <VerifiedBadge tooltip={`Подтверждено ${new Date(item.verifiedAt).toLocaleDateString()}`} size={15} />
                      )}
                      <button className={styles.expEditBtn} onClick={() => startEdit(item)} title={t('expEdit')}>✎</button>
                      <button className={styles.expDeleteBtn} onClick={() => handleDelete(item.id)}>×</button>
                    </div>
                  </div>
                  {item.description && <p className={styles.expDesc}>{item.description}</p>}
                </>
              )}
              <div className={styles.expDocs}>
                {savingPhotoId === item.id && (
                  <span style={{ fontSize: 11, color: '#868897' }}>{t('expSaving')}…</span>
                )}
                <CreateImagesInput
                  key={`${item.id}-${(item.documentUrls ?? []).length}`}
                  activeImages={(item.documentUrls ?? []).filter(u => u && u.trim())}
                  isOnlyShow={false}
                  onFilesChange={(files) => handleExpFiles(item.id, files, item.documentUrls ?? [])}
                  onActiveImagesChange={(urls) => handleExpImagesChange(item.id, urls)}
                  maxFiles={5}
                  size="xs"
                  showBigFirstItem={false}
                  allowMultipleFiles={true}
                  allowedTypes={['image/jpeg', 'image/jpg', 'image/png', 'image/webp']}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

// ─── IdentitySection ──────────────────────────────────────

export function IdentitySection() {
  const t = useTranslations('dashboard')
  const [docUrl, setDocUrl] = useState<string | null>(null)
  const [confirmed, setConfirmed] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    fetch('/api/teacher/identity')
      .then(r => r.json())
      .then(d => { setDocUrl(d.passportDocumentUrl ?? null); setConfirmed(d.pasportConfirmed ?? null) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploading(true)
    try {
      const url = await uploadFile(file, 'identity-docs')
      await fetch('/api/teacher/identity', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passportDocumentUrl: url }),
      })
      setDocUrl(url)
    } catch {
      toast.error(t('saveErrorMsg'))
    } finally {
      setUploading(false)
    }
  }

  if (loading) return null
  return (
    <>
      <div className={styles.divider} />
      <div className={styles.section}>
        <div className={styles.sectionLabel}>{t('identitySection')}</div>
        <div className={styles.identityRow}>
          <div className={styles.identityStatus}>
            {!docUrl && <span className={styles.identityPending}>{t('identityNotUploaded')}</span>}
            {docUrl && !confirmed && <span className={styles.identityUploaded}>{t('identityUploaded')}</span>}
            {docUrl && confirmed && (
              <span className={styles.identityConfirmed}>
                <VerifiedBadge tooltip={t('identityConfirmedTooltip')} size={14} />
                {t('identityConfirmed')}
              </span>
            )}
          </div>
          <button className={styles.securityBtn} onClick={() => fileRef.current?.click()} disabled={uploading}>
            {uploading ? '…' : docUrl ? t('identityReplace') : t('identityUpload')}
          </button>
        </div>
        <input ref={fileRef} type="file" accept="image/jpeg,image/jpg,image/png,image/webp" style={{ display: 'none' }} onChange={handleFile} />
      </div>
    </>
  )
}

// ─── AboutSection (bio) ────────────────────────────────────

export function AboutSection() {
  const t = useTranslations('dashboard')
  const [bio, setBio] = useState('')
  const [initialBio, setInitialBio] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetch('/api/me')
      .then(r => r.json())
      .then(d => { setBio(d.bio ?? ''); setInitialBio(d.bio ?? '') })
      .catch(() => {})
      .finally(() => setLoaded(true))
  }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      const res = await fetch('/api/profile/edit/teacher', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bio: bio.trim() || null }),
      })
      if (!res.ok) throw new Error()
      setInitialBio(bio)
      toast.success(t('changesSaved'))
    } catch {
      toast.error(t('saveErrorMsg'))
    } finally {
      setSaving(false)
    }
  }

  if (!loaded) return null

  return (
    <div className={styles.section}>
      <div className={styles.sectionLabel}>{t('aboutSection')}</div>
      <textarea
        className={styles.textarea}
        rows={4}
        maxLength={2000}
        value={bio}
        onChange={e => setBio(e.target.value)}
        placeholder={t('aboutPlaceholder')}
      />
      <span className={styles.charCount}>{bio.length} / 2000</span>
      {bio !== initialBio && (
        <div className={styles.saveRow}>
          <button className={styles.saveBtn} onClick={handleSave} disabled={saving}>
            {saving && <span className={styles.spinner} />}
            {saving ? t('saving') : t('saveChanges')}
          </button>
        </div>
      )}
    </div>
  )
}

// ─── TeachingConfigSection (languages + subjects) ─────────

export function SubjectsEditModal({ initial, onClose, onSaved, required = false }: { initial: string[]; onClose: () => void; onSaved?: (ids: string[]) => void; required?: boolean }) {
  const t = useTranslations('dashboard')
  const [ids, setIds] = useState<string[]>(initial)
  const [saving, setSaving] = useState(false)

  const [attemptedClose, setAttemptedClose] = useState(false)
  const showError = attemptedClose && ids.length === 0
  useEffect(() => {
    if (!required) return
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAttemptedClose(true)
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [required])

  const handleSave = async () => {
    if (ids.length === 0) return
    setSaving(true)
    try {
      const res = await fetch('/api/profile/edit/teacher/categories', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categoryIds: ids }),
      })
      if (!res.ok) throw new Error()
      onSaved?.(ids)
      toast.success(t('changesSaved'))
      onClose()
    } catch {
      toast.error(t('saveErrorMsg'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalWindowDefault isOpen onClose={required ? () => setAttemptedClose(true) : onClose}>
      <div className={styles.teachingModal}>
        {required ? (
          <div className={styles.subjectIntro}>
            <h2>{t('requiredSubjectsTitle')}</h2>
            <p>{t('requiredSubjectsSubtitle')}</p>
          </div>
        ) : <p className={styles.teachingModalTitle}>{t('editSubjectsTitle')}</p>}
        <CategorySelect value={ids} onChange={setIds} maxLevel={1} error={showError} />
        {showError && <p className={styles.subjectRequiredError} role="alert">{t('requiredSubjectsError')}</p>}
        <div className={styles.saveRow}>
          <button className={styles.saveBtn} onClick={handleSave} disabled={saving || ids.length === 0}>
            {saving && <span className={styles.spinner} />}
            {saving ? t('saving') : t('saveChanges')}
          </button>
        </div>
      </div>
    </ModalWindowDefault>
  )
}

function TeachingPicker({ field, initial, options }: {
  field: 'languages' | 'categoryIds'
  initial: string[]
  options: { id: string; label: string }[]
}) {
  const t = useTranslations('dashboard')
  const [values, setValues] = useState(initial)
  const [saved, setSaved] = useState(initial)
  const [busy, setBusy] = useState(false)
  const details = useRef<HTMLDetailsElement>(null)
  const subjects = field === 'categoryIds'
  const Icon = subjects ? BookOpen : Globe

  async function save() {
    setBusy(true)
    try {
      const response = await fetch(subjects ? '/api/profile/edit/teacher/categories' : '/api/profile/edit/teacher', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ [field]: values }),
      })
      if (!response.ok) throw new Error()
      setSaved(values)
      if (details.current) details.current.open = false
      toast.success(t('changesSaved'))
    } catch { toast.error(t('saveErrorMsg')) } finally { setBusy(false) }
  }

  return <details ref={details} className={styles.teachingPicker} onToggle={event => {
    if (!event.currentTarget.open) setValues(saved)
  }}>
    <summary><Icon size={15} /><span>{t(subjects ? 'editSubjectsBtn' : 'editLanguagesBtn')}</span><ChevronDown size={14} />
      {values.length > 0 && <span className={styles.pickedTags}>{values.map(id =>
        <span key={id}><Check size={11} />{options.find(item => item.id === id)?.label ?? id}</span>)}</span>}
    </summary>
    <div className={styles.pickerOptions}>{options.map(option => <label key={option.id}>
      <input type="checkbox" checked={values.includes(option.id)} disabled={busy} onChange={event =>
        setValues(event.target.checked ? [...values, option.id] : values.filter(id => id !== option.id))} />
      {option.label}
    </label>)}</div>
    {(values.length !== saved.length || values.some(id => !saved.includes(id))) && <button type="button" className={styles.saveBtn} onClick={save} disabled={busy || !values.length}>
      {t(busy ? 'saving' : 'saveChanges')}
    </button>}
  </details>
}

export function TeachingConfigSection() {
  const locale = useLocale()
  const categories = useCategories(locale)
  const [profile, setProfile] = useState<{ languages: string[]; categoryIds: string[] } | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/me', { signal: controller.signal }).then(r => r.json()).then(data => {
      if (Array.isArray(data.languages) && Array.isArray(data.categories))
        setProfile({ languages: data.languages, categoryIds: data.categories.map((row: { category: { id: string } }) => row.category.id) })
    }).catch(() => {})
    return () => controller.abort()
  }, [])
  if (!profile || !categories.data) return null
  return <div className={styles.teachingPickers}>
    <TeachingPicker field="categoryIds" initial={profile.categoryIds} options={categories.data
      .filter(c => c.levelNumber <= 1 || profile.categoryIds.includes(c.id)).map(c => ({ id: c.id, label: c.name }))} />
    <TeachingPicker field="languages" initial={profile.languages} options={TEACHER_LANGUAGES.map(l => ({ id: l.code, label: l.native }))} />
  </div>
}

interface Props {
  name: string
  email: string
  phone: string
  avatarUrl: string | null
  statsId: string
  requiresSubjects?: boolean
  skipTelegramWelcome?: boolean
  saveError: string
  saveSuccess: boolean
  avatarInputRef: RefObject<HTMLInputElement | null>
  onNameChange: (v: string) => void
  onPhoneChange: (v: string) => void
  onAvatarUploadClick: () => void
  onAvatarRemove: () => void
  onChangeEmail: () => void
  onChangePassword: () => void
  onTranscripts: () => void
  onBookmarks: () => void
  serviceLabels?: string[]
  savingPersonal?: boolean
  savingServices?: boolean
  personalDirty?: boolean
  servicesSuccess?: boolean
  onSavePersonal?: () => void
  onSaveServices?: (labels: string[]) => void
  isVip?: boolean
  vipExpiresAt?: string | null
}

export function DashboardProfilePanel({
  name, email, phone, avatarUrl, statsId, requiresSubjects = false, skipTelegramWelcome = false,
  savingPersonal = false, savingServices = false,
  personalDirty = false,
  saveError, saveSuccess, servicesSuccess = false,
  avatarInputRef,
  onNameChange, onPhoneChange,
  onAvatarUploadClick, onAvatarRemove,
  onSavePersonal, onSaveServices,
  onChangeEmail, onChangePassword,
  onTranscripts, onBookmarks,
  serviceLabels = [],
  isVip = false,
  vipExpiresAt = null,
}: Props) {
  const t = useTranslations('dashboard')
  const [tgModalOpen, setTgModalOpen] = useState(false)
  const [subjectsOpen, setSubjectsOpen] = useState(false)
  const [mobileExpanded, setMobileExpanded] = useState(false)

  useEffect(() => {
    if (requiresSubjects) {
      setSubjectsOpen(true)
      return
    }
    if (!skipTelegramWelcome && !localStorage.getItem(TG_MODAL_KEY)) {
      const timer = setTimeout(() => setTgModalOpen(true), 800)
      return () => clearTimeout(timer)
    }
  }, [requiresSubjects, skipTelegramWelcome])

  const handleTgModalClose = () => {
    setTgModalOpen(false)
    localStorage.setItem(TG_MODAL_KEY, '1')
  }

  return (
    <aside className={styles.panel}>
      <div className={styles.scroll}>

        {/* Avatar hero */}
        <div className={styles.avatarHero}>
          <div className={styles.avatarWrap} onClick={onAvatarUploadClick}>
            {isVip && <div className={styles.rgbRing} aria-hidden />}
            <div className={`${styles.avatarRing} ${isVip ? styles.avatarRingVip : ''}`}>
              <ProfileAvatar src={avatarUrl} name={name} size={72} className={styles.avatarImg} fallbackClassName={styles.avatarInitials} />
            </div>
            <div className={styles.avatarEditBadge}>
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
            </div>
          </div>
          <div className={styles.heroName}>{name || t('yourName')}</div>
          <div className={styles.heroRole}>{t('teacher')}</div>
          {isVip ? (
            <div className={styles.vipBadge}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z"/>
              </svg>
              {vipExpiresAt ? t('vipUntil', { date: new Date(vipExpiresAt).toLocaleDateString() }) : t('vipInfinite')}
            </div>
          ) : (
            <Link href="/vip" className={styles.getVipBtn}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z"/>
              </svg>
              {t('getVip')}
            </Link>
          )}
          <TelegramSection showWelcome={tgModalOpen && !subjectsOpen && !skipTelegramWelcome} onWelcomeClose={handleTgModalClose} />
        </div>

        <div className={styles.divider} />

        {/* Row 1: Basic info (left) + Security (right) */}
        <div className={styles.contentGrid}>
          <div className={styles.gridCol}>
            <div className={styles.section}>
              <div className={styles.sectionLabel}>{t('basicInfo')}</div>
              <div className={styles.field}>
                <label className={styles.label}>{t('fullName')}</label>
                <input
                  className={styles.input}
                  type="text"
                  value={name}
                  onChange={e => onNameChange(e.target.value)}
                  placeholder={t('yourName')}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>{t('phone')}</label>
                <input
                  className={styles.input}
                  type="tel"
                  value={phone}
                  onChange={e => onPhoneChange(e.target.value)}
                  placeholder="+7 999 000 00 00"
                />
              </div>
              {personalDirty && (
                <div className={styles.saveRow}>
                  <button className={styles.saveBtn} onClick={onSavePersonal} disabled={savingPersonal}>
                    {savingPersonal && <span className={styles.spinner} />}
                    {savingPersonal ? t('saving') : t('saveChanges')}
                  </button>
                </div>
              )}
              {saveError && <span className={styles.errorMsg}>{saveError}</span>}
              {saveSuccess && <span className={styles.successMsg}>{t('changesSaved')}</span>}
              {avatarUrl && (
                <button type="button" className={styles.removeAvatarBtn} onClick={onAvatarRemove}>
                  {t('removePhoto')}
                </button>
              )}
            </div>

            <AboutSection />

            <div className={styles.section}>
              <div className={styles.sectionLabel}>{t('serviceLabelsLabel')}</div>
              <TeachingConfigSection />
            </div>

            <ExperienceSection />
          </div>

          <div className={styles.gridCol}>
            <div className={styles.section}>
              <div className={styles.sectionLabel}>{t('security')}</div>
              <div className={styles.securityRow}>
                <div className={styles.securityInfo}>
                  <span className={styles.securityLabel}>{t('email')}</span>
                  <span className={styles.securityValue}>{profileEmail(email) ?? t('emailNotProvided')}</span>
                </div>
                <button className={styles.securityBtn} onClick={onChangeEmail}>{t('change')}</button>
              </div>
              <div className={styles.securityRow}>
                <div className={styles.securityInfo}>
                  <span className={styles.securityLabel}>{t('password')}</span>
                  <span className={styles.securityValue}>••••••••</span>
                </div>
                <button className={styles.securityBtn} onClick={onChangePassword}>{t('change')}</button>
              </div>
            </div>
            <IdentitySection />
          </div>
        </div>

        <div className={styles.divider} />

        {/* Row 2: Quick links + Promo — both collapse on mobile */}
        <div className={!mobileExpanded ? styles.actionsWrapCollapsed : styles.actionsWrap}>
          <div className={styles.contentGrid}>
            <div className={styles.gridCol}>
              <div className={styles.section} id="dashboard-history-tools">
                <div className={styles.sectionLabel}>{t('historyTools')}</div>
                <div className={styles.actions}>
                  <button className={styles.actionBtn} onClick={onTranscripts}>
                    <span className={styles.actionIcon}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                        <line x1="16" y1="13" x2="8" y2="13" />
                        <line x1="16" y1="17" x2="8" y2="17" />
                      </svg>
                    </span>
                    {t('callTranscripts')}
                  </button>
                  <button className={styles.actionBtn} onClick={onBookmarks}>
                    <span className={styles.actionIcon}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                        <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z" />
                      </svg>
                    </span>
                    {t('bookmarks')}
                  </button>
                  <Link href={`/statistics/${statsId}`} className={styles.actionBtn}>
                    <span className={styles.actionIcon}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                        <line x1="18" y1="20" x2="18" y2="10" />
                        <line x1="12" y1="20" x2="12" y2="4" />
                        <line x1="6" y1="20" x2="6" y2="14" />
                      </svg>
                    </span>
                    {t('statistics')}
                  </Link>
                  <Link href={`/calendar/${statsId}`} className={styles.actionBtn}>
                    <span className={styles.actionIcon}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                        <rect x="3" y="4" width="18" height="18" rx="2" />
                        <path d="M16 2v4M8 2v4M3 10h18" />
                      </svg>
                    </span>
                    {t('calendar')}
                  </Link>
                  <Link href="/complaints" className={styles.actionBtn}>
                    <span className={styles.actionIcon}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                        <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
                      </svg>
                    </span>
                    {t('complaintsLink')}
                  </Link>
                  <Link href="/notifications" className={styles.actionBtn}>
                    <span className={styles.actionIcon}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                      </svg>
                    </span>
                    {t('notificationsLink')}
                  </Link>
                </div>
              </div>
            </div>

            <div className={styles.gridCol}>
              <PromoCodeSection />
            </div>
          </div>

          <button className={styles.showAllBtn} onClick={() => setMobileExpanded(true)}>
            {t('showAll')}
          </button>
        </div>

        <div className={styles.divider} />

        <button className={styles.logoutBtn} onClick={() => signOut({ callbackUrl: '/login' })}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          {t('logout')}
        </button>

        {subjectsOpen && (
          <SubjectsEditModal initial={[]} required onClose={() => {
            setSubjectsOpen(false)
            if (!skipTelegramWelcome) setTgModalOpen(true)
          }} />
        )}

      </div>
    </aside>
  )
}
