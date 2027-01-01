'use client'

import { CreateServiceModal } from '@/widgets/Dashboard/CreateServiceModal/CreateServiceModal'
import { ChatBubbleIcon, ChatCloseIcon } from '@/widgets/Chat/icons'
import { StudentAvatar } from '@/widgets/ProfileB/StudentAvatar'
import { HomeworkTab } from './HomeworkTab'
import {getDisplayName} from '@/shared/utils/transliterate'
import {formatGradeLabel} from '@/shared/lib/formatGrade'
import { DateTimePickerField } from '@/shared/ui/Calendar/DateTimePickerField'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import styles from './StudentDetailModal.module.scss'

interface ErrorItem {
  id: string
  createdAt: string
  description: string | null
  fragment: string | null
  isCorrection: boolean
  teacherComment: string | null
  categories: { id: string; name: string }[]
}

interface Meeting {
  id: string
  title: string
  scheduledAt: string | null
  roomName: string | null
  /** 'calendar' = lives only in the calendar's own JSON blob — no per-event
   * delete route exists for those yet, so it isn't cancellable from here. */
  type?: 'conference' | 'booking' | 'calendar'
}

interface StudentData {
  id: string
  name: string
  email: string
  avatarUrl: string | null
  schoolGrade: number | null
  courseNumber: number | null
}

interface ServiceOption {
  id: string
  title: string
  price: number
  duration: number
}

interface Props {
  studentId: string
  studentName: string
  studentNameTransliterated?: string | null
  studentInitials: string
  avatarColor: string
  avatarTextColor: string
  subject: string
  teacherId?: string
  onClose: () => void
}

type Tab = 'meetings' | 'errors' | 'schedule' | 'homework'

function formatDate(iso: string) {
  const d = new Date(iso)
  return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function formatDateShort(iso: string) {
  const d = new Date(iso)
  return d.toLocaleString('ru-RU', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function localDatetimeToISO(value: string): string {
  return new Date(value).toISOString()
}

function todayYMD(): string {
  return new Date().toISOString().split('T')[0]
}

export function StudentDetailModal({
  studentId, studentName, studentNameTransliterated, studentInitials, avatarColor, avatarTextColor, subject, teacherId, onClose,
}: Props) {
  const t = useTranslations('dashboard')
  const tChat = useTranslations('chat')
  const locale = useLocale()
  const router = useRouter()
  const displayName = getDisplayName(studentName, locale, studentNameTransliterated)
  const [tab, setTab] = useState<Tab>('meetings')
  const [offerOpen, setOfferOpen] = useState(false)
  const [chatLoading, setChatLoading] = useState(false)
  const [student, setStudent] = useState<StudentData | null>(null)
  const [errorFilter, setErrorFilter] = useState<'all' | 'open' | 'fixed'>('all')
  const [errors, setErrors] = useState<ErrorItem[]>([])
  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [loading, setLoading] = useState(true)
  const [services, setServices] = useState<ServiceOption[]>([])

  const [schedTitle, setSchedTitle] = useState(t('sdmDefaultTitle', { name: displayName }))
  const [schedDate, setSchedDate] = useState('')
  const [schedTime, setSchedTime] = useState('')
  const schedAt = schedDate && schedTime ? `${schedDate}T${schedTime}` : ''
  const [schedDuration, setSchedDuration] = useState(60)
  const [schedServiceId, setSchedServiceId] = useState('')
  const [schedLoading, setSchedLoading] = useState(false)
  const [schedError, setSchedError] = useState<string | null>(null)
  const [schedConflict, setSchedConflict] = useState<{ title: string; scheduledAt: string } | null>(null)
  const [schedSuccess, setSchedSuccess] = useState(false)

  const fixedCount = errors.filter(error => error.isCorrection).length
  const errorFilters = [
    { id: 'all', label: t('sdmFilterAll'), count: errors.length },
    { id: 'open', label: t('sdmFilterOpen'), count: errors.length - fixedCount },
    { id: 'fixed', label: t('sdmFilterFixed'), count: fixedCount },
  ] as const
  const visibleErrors = errors.filter(error => errorFilter === 'all' || error.isCorrection === (errorFilter === 'fixed'))

  const modalRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    fetch(`/api/teacher/student-detail?studentId=${studentId}`)
      .then(r => r.json())
      .then(data => {
        if (data.student) setStudent(data.student)
        if (Array.isArray(data.errors)) setErrors(data.errors)
        if (Array.isArray(data.meetings)) setMeetings(data.meetings)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [studentId])

  useEffect(() => {
    if (!teacherId) return
    fetch(`/api/services?teacherId=${teacherId}&lang=${locale}`)
      .then(r => r.json())
      .then(d => { if (Array.isArray(d.services)) setServices(d.services) })
      .catch(() => {})
  }, [teacherId])

  const deleteError = async (errorId: string) => {
    setErrors(prev => prev.filter(e => e.id !== errorId))
    await fetch(`/api/teacher/student-detail?errorId=${errorId}`, { method: 'DELETE' })
  }

  const toggleErrorStatus = async (errorId: string, isCorrection: boolean) => {
    setErrors(prev => prev.map(e => (e.id === errorId ? { ...e, isCorrection } : e)))
    try {
      await fetch(`/api/teacher/student-detail?errorId=${errorId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isCorrection }),
      })
    } catch {}
  }

  const saveErrorComment = async (errorId: string, teacherComment: string) => {
    const value = teacherComment.trim() || null
    setErrors(prev => prev.map(e => (e.id === errorId ? { ...e, teacherComment: value } : e)))
    try {
      await fetch(`/api/teacher/student-detail?errorId=${errorId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teacherComment: value }),
      })
    } catch {}
  }

  const cancelMeeting = async (conferenceId: string) => {
    setMeetings(prev => prev.filter(m => m.id !== conferenceId))
    await fetch(`/api/teacher/schedule-meeting?conferenceId=${conferenceId}`, { method: 'DELETE' })
  }

  const submitSchedule = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!schedAt) return
    setSchedLoading(true)
    setSchedError(null)
    setSchedConflict(null)
    const tid = toast.loading(t('sdmSchedulingToast'))
    try {
      const res = await fetch('/api/teacher/schedule-meeting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId, title: schedTitle, scheduledAt: localDatetimeToISO(schedAt), durationMinutes: schedDuration, ...(schedServiceId ? { serviceId: schedServiceId } : {}) }),
      })
      const data = await res.json()
      if (res.status === 409 && data.conflict) {
        setSchedConflict(data.conflict)
        toast.error(t('sdmConflictToast'), { id: tid })
      } else if (!res.ok || data.error) {
        const msg = data.error ?? t('sdmErrorFallback')
        setSchedError(msg)
        toast.error(msg, { id: tid })
      } else {
        toast.success(t('sdmSuccessToast'), { id: tid })
        setSchedSuccess(true)
        setMeetings(prev => [
          ...prev,
          { id: data.id, title: schedTitle, scheduledAt: localDatetimeToISO(schedAt), roomName: data.roomName },
        ].sort((a, b) => new Date(a.scheduledAt ?? 0).getTime() - new Date(b.scheduledAt ?? 0).getTime()))
        setSchedTitle(t('sdmDefaultTitle', { name: displayName }))
        setSchedDate(''); setSchedTime('')
        setTimeout(() => setSchedSuccess(false), 3000)
      }
    } catch {
      setSchedError(t('sdmConnectionError'))
      toast.error(t('sdmConnectionToast'), { id: tid })
    } finally {
      setSchedLoading(false)
    }
  }

  // Get-or-create the conversation before navigating so the teacher lands on
  // /chats with the conversation already in the list, instead of a page that
  // then has to figure out who to talk to (ChatShell doesn't read query
  // params yet — see .autopilot/chat-system/interfaces.md, "Контракт ChatWidget").
  const goToChat = async () => {
    if (chatLoading) return
    setChatLoading(true)
    try {
      const res = await fetch('/api/chat/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ otherId: studentId }),
      })
      const data = await res.json().catch(() => null)
      if (res.ok && data?.conversation?.id) {
        router.push(`/chats?conversationId=${data.conversation.id}`)
      } else {
        router.push('/chats')
      }
    } catch {
      router.push('/chats')
    } finally {
      setChatLoading(false)
    }
  }

  return (
    <>
    {teacherId && (
      <CreateServiceModal
        open={offerOpen}
        onClose={() => setOfferOpen(false)}
        teacherId={teacherId}
        onCreated={() => {}}
        initialStudentId={studentId}
        initialIsPersonal
      />
    )}
    <div className={styles.overlay} onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className={`${styles.modal} ${tab === 'errors' ? styles.errorsModal : ''}`} ref={modalRef}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.studentInfo}>
            {student?.avatarUrl ? <StudentAvatar name={displayName} avatarUrl={student.avatarUrl} size={44}/> :
            <div className={styles.avatar} style={{ background: avatarColor, color: avatarTextColor }}>
              {studentInitials}
            </div>}
            <div>
              <div className={styles.studentNameRow}>
                <div className={styles.studentName}>{displayName}</div>
                {student && formatGradeLabel(student.schoolGrade, student.courseNumber) && (
                  <span className={styles.gradeBadge}>{formatGradeLabel(student.schoolGrade, student.courseNumber)}</span>
                )}
              </div>
              {subject && <div className={styles.studentSubject}>{subject}</div>}
              {student?.email && <div className={styles.studentEmail}>{student.email}</div>}
            </div>
          </div>
          <div className={styles.headerActions}>
            <button className={styles.chatBtn} onClick={goToChat} disabled={chatLoading}>
              <ChatBubbleIcon size={13} strokeWidth={2} />
              {tChat('goToChat')}
            </button>
            {teacherId && (
              <button className={styles.offerBtn} onClick={() => setOfferOpen(true)}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M20 12V22H4V12" /><path d="M22 7H2v5h20V7z" /><path d="M12 22V7" />
                  <path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z" />
                  <path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z" />
                </svg>
                {t('sdmOfferBtn')}
              </button>
            )}
            <button className={styles.closeBtn} onClick={onClose}>
              <ChatCloseIcon size={16} strokeWidth={2.5} />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className={styles.tabs}>
          <button className={`${styles.tab} ${tab === 'meetings' ? styles.tabActive : ''}`} onClick={() => setTab('meetings')}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
            {t('sdmTabMeetings')} {meetings.length > 0 && <span className={styles.tabBadge}>{meetings.length}</span>}
          </button>
          <button className={`${styles.tab} ${tab === 'errors' ? styles.tabActive : ''}`} onClick={() => setTab('errors')}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            {t('sdmTabErrors')} {errors.length > 0 && <span className={styles.tabBadge}>{errors.length}</span>}
          </button>
          <button className={`${styles.tab} ${tab === 'schedule' ? styles.tabActive : ''}`} onClick={() => setTab('schedule')}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
            </svg>
            {t('sdmTabSchedule')}
          </button>
          <button className={`${styles.tab} ${tab === 'homework' ? styles.tabActive : ''}`} onClick={() => setTab('homework')}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" />
            </svg>
            {t('sdmTabHomework')}
          </button>
        </div>

        {/* Body */}
        <div className={styles.body}>
          {loading && <div className={styles.loading}>{t('sdmLoading')}</div>}

          {/* Meetings tab */}
          {!loading && tab === 'meetings' && (
            <div className={styles.section}>
              {meetings.length === 0 ? (
                <div className={styles.empty}>
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                    <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
                  </svg>
                  <span>{t('sdmNoMeetings')}</span>
                </div>
              ) : (
                <div className={styles.meetingList}>
                  {meetings.map(m => (
                    <div key={m.id} className={styles.meetingCard}>
                      <div className={styles.meetingIcon}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                          <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
                        </svg>
                      </div>
                      <div className={styles.meetingInfo}>
                        <div className={styles.meetingTitle}>{m.title}</div>
                        {m.scheduledAt && <div className={styles.meetingTime}>{formatDateShort(m.scheduledAt)}</div>}
                      </div>
                      {m.type !== 'calendar' && (
                        <button className={styles.cancelBtn} title={t('sdmCancelTitle')} onClick={() => cancelMeeting(m.id)}>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                          </svg>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <button className={styles.scheduleLink} onClick={() => setTab('schedule')}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                {t('sdmScheduleMeetingBtn')}
              </button>
            </div>
          )}

          {/* Errors tab */}
          {!loading && tab === 'errors' && (
            <div className={styles.section}>
              {errors.length === 0 ? (
                <div className={styles.empty}>
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                    <path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                  <span>{t('sdmNoErrors')}</span>
                </div>
              ) : (
                <>
                <div className={styles.errorFilters} role="group" aria-label={t('sdmTabErrors')}>
                  {errorFilters.map(filter => (
                    <button key={filter.id} type="button" aria-pressed={errorFilter === filter.id}
                      onClick={() => setErrorFilter(filter.id)}>
                      {filter.label} <span>{filter.count}</span>
                    </button>
                  ))}
                </div>
                {!visibleErrors.length && <p className={styles.empty}>{t('sdmFilterEmpty')}</p>}
                <div className={styles.errorList}>
                  {visibleErrors.map(err => (
                    <div key={err.id} className={`${styles.errorCard} ${err.isCorrection ? styles.errorCardFixed : ''}`}>
                      <div className={styles.errorMeta}>
                        <span className={styles.errorDate}>{formatDate(err.createdAt)}</span>
                        {err.isCorrection ? (
                          <button
                            className={styles.fixedBadge}
                            onClick={() => toggleErrorStatus(err.id, false)}
                            title={t('sdmUnmarkFixedTitle')}
                          >
                            {t('sdmFixedBadge')}
                          </button>
                        ) : (
                          <button
                            className={styles.markFixedBtn}
                            onClick={() => toggleErrorStatus(err.id, true)}
                            title={t('sdmMarkFixedTitle')}
                          >
                            {t('sdmFilterOpen')}
                          </button>
                        )}
                      </div>
                      {err.description && <div className={styles.errorDesc}>{err.description}</div>}
                      {err.fragment && <blockquote className={styles.errorFragment}>{err.fragment}</blockquote>}
                      {err.categories.length > 0 && (
                        <div className={styles.catRow}>
                          {err.categories.map(c => (
                            <span key={c.id} className={styles.catTag}>{c.name}</span>
                          ))}
                        </div>
                      )}
                      <details className={styles.errorComment}>
                        <summary>{err.teacherComment || t('sdmAddComment')}</summary>
                        <textarea aria-label={t('sdmCommentPlaceholder')}
                        className={styles.commentField}
                        defaultValue={err.teacherComment ?? ''}
                        placeholder={t('sdmCommentPlaceholder')}
                        onBlur={(e) => {
                          const value = e.target.value
                          if (value.trim() !== (err.teacherComment ?? '').trim()) {
                            saveErrorComment(err.id, value)
                          }
                        }}
                      />
                      </details>
                      <button className={styles.deleteErrBtn} onClick={() => deleteError(err.id)} title={t('sdmDeleteTitle')}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
                          <path d="M10 11v6M14 11v6" />
                          <path d="M9 6V4h6v2" />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
                </>
              )}
            </div>
          )}

          {/* Homework tab */}
          {tab === 'homework' && (
            <div className={styles.section}>
              <HomeworkTab studentId={studentId} teacherId={teacherId} />
            </div>
          )}

          {/* Schedule tab */}
          {!loading && tab === 'schedule' && (
            <div className={styles.section}>
              {schedSuccess && (
                <div className={styles.successBanner}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                  {t('sdmScheduledSuccess')}
                </div>
              )}
              <form className={styles.schedForm} onSubmit={submitSchedule}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t('sdmFormTitleLabel')}</label>
                  <input
                    className={styles.formInput}
                    value={schedTitle}
                    onChange={e => setSchedTitle(e.target.value)}
                    placeholder={t('sdmFormTitlePlaceholder')}
                    required
                    disabled={schedLoading}
                  />
                </div>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t('sdmFormDateLabel')}</label>
                  <DateTimePickerField
                    date={schedDate}
                    time={schedTime}
                    onDateChange={d => { setSchedDate(d); setSchedConflict(null); setSchedError(null) }}
                    onTimeChange={t => { setSchedTime(t); setSchedConflict(null); setSchedError(null) }}
                    minDate={todayYMD()}
                    placeholder={t('sdmFormDateLabel')}
                  />
                </div>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>{t('sdmFormDurationLabel')}</label>
                  <div className={styles.durationRow}>
                    {[30, 45, 60, 90, 120].map(min => (
                      <button
                        key={min}
                        type="button"
                        className={`${styles.durationBtn} ${schedDuration === min ? styles.durationBtnActive : ''}`}
                        onClick={() => setSchedDuration(min)}
                        disabled={schedLoading}
                      >
                        {min < 60 ? `${min} ${t('sdmDurationMin')}` : `${min / 60} ${t('sdmDurationH')}`}
                      </button>
                    ))}
                  </div>
                </div>

                {services.length > 0 && (
                  <div className={styles.formField}>
                    <label className={styles.formLabel}>{t('sdmFormServiceLabel')}</label>
                    <select
                      className={styles.formInput}
                      value={schedServiceId}
                      onChange={e => setSchedServiceId(e.target.value)}
                      disabled={schedLoading}
                    >
                      <option value=''>{t('sdmFormServiceNone')}</option>
                      {services.map(s => (
                        <option key={s.id} value={s.id}>
                          {s.title} — {s.price.toLocaleString()} ₽ / {s.duration} {t('sdmDurationMin')}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {schedConflict && (
                  <div className={styles.conflictBanner}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                      <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
                    </svg>
                    <span>
                      {t('sdmConflictMsg', {
                        title: schedConflict.title,
                        time: schedConflict.scheduledAt ? t('sdmConflictAt', { time: formatDate(schedConflict.scheduledAt) }) : '',
                      })}
                    </span>
                  </div>
                )}

                {schedError && !schedConflict && (
                  <div className={styles.errorBanner}>{schedError}</div>
                )}

                <button
                  type="submit"
                  className={styles.submitBtn}
                  disabled={schedLoading || !schedTitle.trim() || !schedAt}
                >
                  {schedLoading ? t('sdmSubmitLoading') : t('sdmSubmitBtn')}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
    </>
  )
}
