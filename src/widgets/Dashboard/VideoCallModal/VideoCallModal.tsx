'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useTranslations } from 'next-intl'
import { CategorySelect } from '@/shared/ui/inputs/CategorySelect/CategorySelect'
import { StudentAvatar } from '@/widgets/ProfileB/StudentAvatar'
import { useCallLabels } from './copy'
import styles from './VideoCallModal.module.scss'

interface MyStudent {
  id: string
  name: string
  email: string
  avatarUrl: string | null
}

interface Props {
  defaultName: string
  onClose: () => void
  isStudent?: boolean
  initialStudentId?: string
  initialStudentIds?: string[]
  initialTopic?: string
}

type Step = 'name' | 'details'
type AccessType = 'ALL' | 'MY_STUDENTS' | 'SELECTED'

export function VideoCallModal({ defaultName, onClose, isStudent = false, initialStudentId, initialStudentIds, initialTopic }: Props) {
  const t = useTranslations('dashboard.videoCallModal')
  const router = useRouter()
  const label = useCallLabels()
  const [roster] = useState(() => new Set(isStudent ? [] : [...(initialStudentIds ?? []), ...(initialStudentId ? [initialStudentId] : [])]))

  const ACCESS_LABELS: Record<AccessType, string> = {
    ALL: t('accessAll'),
    MY_STUDENTS: t('accessMyStudents'),
    SELECTED: t('accessSelected'),
  }

  const availableAccessTypes: AccessType[] = isStudent ? ['ALL'] : ['ALL', 'MY_STUDENTS', 'SELECTED']

  // Step 1
  const [roomName, setRoomName] = useState(defaultName || '')
  const [checking, setChecking] = useState(false)
  const [step1Error, setStep1Error] = useState<string | null>(null)

  // Step 2
  const [step, setStep] = useState<Step>('name')
  const [isEnded, setIsEnded] = useState(false)
  const [topic, setTopic] = useState('')
  const [categoryIds, setCategoryIds] = useState<string[]>([])
  const [accessType, setAccessType] = useState<AccessType>(roster.size ? 'SELECTED' : 'ALL')
  const [missing, setMissing] = useState(false)
  const [myStudents, setMyStudents] = useState<MyStudent[]>([])
  const [checkedStudents, setCheckedStudents] = useState<Set<string>>(new Set())
  const [extraEmails, setExtraEmails] = useState('')
  const [creating, setCreating] = useState(false)
  const [step2Error, setStep2Error] = useState<string | null>(null)

  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => { inputRef.current?.focus() }, [step])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    if (step !== 'details' || isStudent || myStudents.length) return
    const controller = new AbortController()
    fetch('/api/call/my-students', {signal: controller.signal})
      .then(r => r.json())
      .then(({students}: {students: MyStudent[]}) => {
        if (!Array.isArray(students) || controller.signal.aborted) return
        const invited = students.filter(s => roster.has(s.id))
        setMissing(invited.length !== roster.size)
        setCheckedStudents(new Set(invited.map(s => s.email)))
        setMyStudents([...invited, ...students.filter(s => !roster.has(s.id))])
      })
      .catch(() => { if (!controller.signal.aborted) setStep2Error(t('errorConnection')) })
    return () => controller.abort()
  }, [step, myStudents.length, isStudent, roster, t])

  const toggleStudent = (email: string) => {
    setCheckedStudents(prev => {
      const next = new Set(prev)
      if (next.has(email)) next.delete(email)
      else next.add(email)
      return next
    })
  }

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault()
    const name = roomName.trim()
    if (!name) return
    setChecking(true)
    setStep1Error(null)
    try {
      const res = await fetch(`/api/call/rooms?name=${encodeURIComponent(name)}`)
      const data = await res.json()
      if (!res.ok) throw new Error('Room unavailable')
      if (data.status === 'active') {
        if (data.hasAccess) {
          router.push(`/call/${data.id}`)
        } else {
          setStep1Error(t('errorNoAccess'))
        }
      } else if (data.status === 'ended') {
        setIsEnded(true)
        setTopic(initialTopic || name)
        setStep('details')
      } else {
        setTopic(initialTopic || name)
        setIsEnded(false)
        setStep('details')
      }
    } catch {
      setStep1Error(t('errorConnection'))
    } finally {
      setChecking(false)
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setStep2Error(null)
    const typedEmails = extraEmails
      .split(/[\n,;]+/)
      .map(s => s.trim())
      .filter(Boolean)
    const allEmails = accessType === 'SELECTED'
      ? [...Array.from(checkedStudents), ...typedEmails]
      : []
    if (accessType === 'SELECTED' && !allEmails.length) {
      setStep2Error(label('required'))
      return
    }
    setCreating(true)
    const tid = toast.loading(t('creating'))
    try {
      const res = await fetch('/api/call/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomName: roomName.trim(),
          topic: topic.trim() || roomName.trim(),
          categoryId: categoryIds[0] || undefined,
          accessType,
          allowedEmails: allEmails,
        }),
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        const msg = data.error === 'no_access' ? t('errorNoAccess') : (data.error ?? t('errorConnection'))
        setStep2Error(msg)
        toast.error(msg, { id: tid })
      } else {
        toast.success(t('created'), { id: tid })
        router.push(`/call/${data.id}`)
      }
    } catch {
      setStep2Error(t('errorConnection'))
      toast.error(t('errorConnectionRetry'), { id: tid })
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className={styles.overlay} onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className={styles.modal} role="dialog" aria-modal="true" aria-label={label('title')}>
        <button className={styles.closeBtn} onClick={onClose} aria-label={label('close')}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        <div className={styles.icon}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M15 10l4.553-2.069A1 1 0 0121 8.82v6.36a1 1 0 01-1.447.894L15 14" />
            <rect x="1" y="6" width="14" height="12" rx="2" />
          </svg>
        </div>

        {/* ── Step 1 ── */}
        {step === 'name' && (
          <>
            <h2 className={styles.title}>{label('title')}</h2>
            <p className={styles.subtitle}>{label('hint')}</p>
            <form onSubmit={handleCheck} className={styles.form}>
              <input
                ref={inputRef}
                className={styles.input}
                type="text"
                aria-label={label('name')} placeholder={label('name')}
                value={roomName}
                onChange={e => { setRoomName(e.target.value); setStep1Error(null) }}
                disabled={checking}
              />
              {step1Error && <p className={styles.error}>{step1Error}</p>}
              <button type="submit" className={styles.submitBtn} disabled={checking || !roomName.trim()}>
                {label(checking ? 'checking' : 'continue')}
              </button>
            </form>
          </>
        )}

        {/* ── Step 2 ── */}
        {step === 'details' && (
          <>
            <h2 className={styles.title}>{label(isEnded ? 'new' : 'settings')}</h2>
            <p className={styles.subtitle}>
              {label(isEnded ? 'ended':'room')} «{roomName}»
            </p>
            <form onSubmit={handleCreate} className={styles.form}>
              <button type="button" className={styles.backBtn} onClick={() => { setStep('name'); setStep2Error(null) }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
                {label('back')}
              </button>

              <div className={styles.divider} />

              <span className={styles.fieldLabel}>{label('topic')}</span>
              <input
                className={styles.input}
                type="text"
                aria-label={label('topic')} placeholder={label('placeholder')}
                value={topic}
                onChange={e => setTopic(e.target.value)}
                disabled={creating}
              />

              <span className={styles.fieldLabel}>{label('subject')}</span>
              <CategorySelect
                placeholder={label('subject')}
                value={categoryIds}
                onChange={setCategoryIds}
                canSelectMany={false}
                maxLevel={2}
              />

              <span className={styles.fieldLabel}>{label('access')}</span>
              <div className={styles.accessRow}>
                {availableAccessTypes.map(type => (
                  <button
                    key={type}
                    type="button"
                    className={`${styles.accessBtn} ${accessType === type ? styles.accessBtnActive : ''}`}
                    onClick={() => setAccessType(type)}
                    disabled={creating}
                  >
                    {ACCESS_LABELS[type]}
                  </button>
                ))}
              </div>

              {accessType === 'SELECTED' && (
                <div className={styles.selectedPanel}>
                  {missing && <p className={styles.error}>{label('missing')}</p>}
                  {myStudents.length > 0 && (
                    <>
                      <span className={styles.selectedLabel}>{label('students')}</span>
                      <div className={styles.studentList}>
                        {myStudents.map(s => (
                          <label key={s.id} className={styles.studentRow}>
                            <input
                              type="checkbox"
                              className={styles.checkbox}
                              checked={checkedStudents.has(s.email)}
                              onChange={() => toggleStudent(s.email)}
                              disabled={creating}
                            />
                            <StudentAvatar name={s.name} avatarUrl={s.avatarUrl} size={28}/>
                            <span className={styles.studentRowName}>{s.name}</span>
                            <span className={styles.studentRowEmail}>{s.email}</span>
                          </label>
                        ))}
                      </div>
                    </>
                  )}
                  <span className={styles.selectedLabel}>{label('extra')}</span>
                  <textarea aria-label={label('extra')}
                    className={styles.textarea}
                    rows={2}
                    placeholder="user@example.com, another@example.com"
                    value={extraEmails}
                    onChange={e => setExtraEmails(e.target.value)}
                    disabled={creating}
                  />
                  {checkedStudents.size > 0 && (
                    <span className={styles.selectedCount}>
                      {label('count')}: {checkedStudents.size}
                    </span>
                  )}
                </div>
              )}

              {step2Error && <p className={styles.error}>{step2Error}</p>}
              <button type="submit" className={styles.submitBtn} disabled={creating}>
                {creating ? t('creating') : label('create')}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
