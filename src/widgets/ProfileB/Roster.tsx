'use client'

import Link from 'next/link'
import {useRouter} from 'next/navigation'
import {useLocale} from 'next-intl'
import {useEffect, useMemo, useRef, useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import {BarChart3, FileText, CalendarDays, ChevronRight, Download, MessageCircle, Search, Video, X} from 'lucide-react'
import {eventStudentIds} from '@/shared/helpers/calendar/eventBilling'
import type {CalendarEvent} from '@/shared/types/Calendar/calendar.types'
import {VideoCallModal} from '@/widgets/Dashboard/VideoCallModal/VideoCallModal'
import {StudentDetailModal} from '@/widgets/Dashboard/StudentDetailModal/StudentDetailModal'
import {Score} from './Assessments'
import {StudentAvatar} from './StudentAvatar'
import {downloadReport, studentName, studentSummary, useAssessments, type StudentProgress} from './assessment'
import {rosterText} from './rosterText'
import {StudentWork, useWork, WorkButton} from './Work'
import styles from './Roster.module.scss'

function dateText(event: CalendarEvent, locale: string) {
  const d = new Date(event.date + 'T00:00')
  const today = new Date()
  const t = rosterText(locale)
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)
  const label =
    d.toDateString() === today.toDateString()
      ? t('today')
      : d.toDateString() === tomorrow.toDateString()
        ? t('tomorrow')
        : d.toLocaleDateString(locale, {
            day: 'numeric',
            month: 'short',
            year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric'
          })
  return label + ', ' + event.startTime
}

function nextByStudent(events: CalendarEvent[]) {
  const map = new Map<string, CalendarEvent>()
  const now = new Date()
  for (const event of events) {
    if (event.noteType === 'note' || event.status === 'cancelled' || event.status === 'completed') continue
    const end = new Date((event.endDate || event.date) + 'T' + (event.endTime || event.startTime))
    if (!(end > now)) continue
    for (const id of eventStudentIds(event)) {
      const current = map.get(id)
      if (!current || event.date + event.startTime < current.date + current.startTime) map.set(id, event)
    }
  }
  return map
}

function StudentLabel({student: s}: {student: StudentProgress}) {
  const locale = useLocale()
  const t = rosterText(locale)
  const name = studentName(s, locale)
  const grade = s.schoolGrade
    ? t('grade').replace('{n}', String(s.schoolGrade))
    : s.courseNumber
      ? t('year').replace('{n}', String(s.courseNumber))
      : ''
  return (
    <span className={styles.person}>
      <StudentAvatar name={name} avatarUrl={s.avatarUrl} size={46} />
      <span>
        <b>{name}</b>
        {grade && <small>{grade}</small>}
      </span>
    </span>
  )
}

function Details({
  teacherId,
  student: s,
  event,
  onClose,
  chat,
  start,
  manage
}: {
  teacherId: string
  student: StudentProgress
  event?: CalendarEvent
  onClose: () => void
  chat: () => void
  start: () => void
  manage: () => void
}) {
  const locale = useLocale()
  const t = rosterText(locale)
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby='student-card-title'
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div>
        <div className={styles.heading}>
          <h2 id='student-card-title'>{t('card')}</h2>
          <button aria-label={t('close')} onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        <div className={styles.columns}>
          <div className={styles.details}>
            <div className={styles.contact}>
              <StudentLabel student={s} />
              <button onClick={chat}>
                <MessageCircle size={18} />
                {t('write')}
              </button>
            </div>
            <div className={styles.upcoming}>
              <small>{event ? dateText(event, locale) : t('none')}</small>
              {event && <h3>{event.title || event.subject || event.serviceTitle}</h3>}
              <div className={styles.links}>
                <button onClick={start}>
                  <Video size={18} />
                  {event ? t('start') : t('call')}
                </button>
                <Link href={'/calendar/' + teacherId}>
                  <CalendarDays size={18} />
                  {t('calendar')}
                </Link>
              </div>
            </div>
            <div className={styles.summary}>
              {studentSummary(s, locale).map(([label, value]) => (
                <div key={label}>
                  <small>{label}</small>
                  <b>{value}</b>
                </div>
              ))}
            </div>
            <div className={styles.links}>
              <Link href={statsUrl(teacherId, s.id)} target='_blank' rel='noopener noreferrer'>
                <BarChart3 size={18} />
                {t('stats')}
              </Link>
              <Link href={'/report/' + encodeURIComponent(s.id)} target='_blank' rel='noopener noreferrer'>
                <FileText size={18} />
                {t('report')}
              </Link>
              <button onClick={() => downloadReport(s, locale)}>
                <Download size={18} />
                {t('downloadSummary')}
              </button>
            </div>
            <button className={styles.manage} onClick={manage}>
              {t('manage')}
              <ChevronRight size={18} />
            </button>
          </div>
          <div className={styles.assignments}>
            <StudentWork studentId={s.id} lessonId={event?.id} />
          </div>
        </div>
      </div>
    </dialog>
  )
}

const statsUrl = (teacher: string, student: string) =>
  '/statistics/' + encodeURIComponent(teacher) + '?student=' + encodeURIComponent(student) + '#assessments'

export function Roster({teacherId}: {teacherId: string}) {
  const locale = useLocale()
  const t = rosterText(locale)
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [pending, setPending] = useState(false)
  const [limit, setLimit] = useState(20)
  const [view, setView] = useState<{id: string; mode: 'card' | 'manage' | 'call'; room?: string}>()
  const [chatBusy, setChatBusy] = useState(false)
  const {data: students, isLoading, isError, refetch} = useAssessments(teacherId)
  const work = useWork()
  const calendar = useQuery<{events: CalendarEvent[]}>({
    queryKey: ['profileB', 'calendar', teacherId],
    queryFn: async ({signal}) => {
      const response = await fetch('/api/teacher/calendar?teacherId=' + encodeURIComponent(teacherId), {signal})
      if (!response.ok) throw new Error('Calendar unavailable')
      return response.json()
    },
    refetchInterval: 60000
  })
  const byStudent = nextByStudent(calendar.data?.events ?? [])
  const review = useMemo(
    () =>
      new Set(
        work.data?.items.filter((a) => a.status === 'SUBMITTED' || a.fileStatus === 'SUBMITTED').map((a) => a.studentId)
      ),
    [work.data]
  )
  const text = query.trim().toLowerCase()
  const filtered = (students ?? []).filter(
    (s) =>
      (!pending || review.has(s.id)) && (!text || (s.name + ' ' + studentName(s, locale)).toLowerCase().includes(text))
  )
  const selected = students?.find((s) => s.id === view?.id)
  const current = selected ? byStudent.get(selected.id) : undefined

  async function chat(id: string) {
    if (chatBusy) return
    setChatBusy(true)
    try {
      const res = await fetch('/api/chat/conversations', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({otherId: id})
      })
      const data = await res.json()
      router.push(
        res.ok && data?.conversation?.id
          ? '/chats?conversationId=' + encodeURIComponent(data.conversation.id)
          : '/chats'
      )
    } catch {
      router.push('/chats')
    } finally {
      setChatBusy(false)
    }
  }
  if (isLoading) return <p role='status'>{t('loading')}</p>
  if (isError)
    return (
      <button onClick={() => refetch()}>
        {t('error')} {t('retry')}
      </button>
    )
  return (
    <section className={styles.roster}>
      <div className={styles.toolbar}>
        <div className={styles.tabs}>
          {[false, true].map((value) => (
            <button
              key={String(value)}
              aria-pressed={pending === value}
              disabled={value && !work.data}
              onClick={() => {
                setPending(value)
                setLimit(20)
              }}
            >
              {value ? t('review') : t('all')}
              <b>{value ? (work.data ? review.size : '—') : students?.length}</b>
            </button>
          ))}
        </div>
        <label className={styles.search}>
          <Search size={18} />
          <input
            aria-label={t('search')}
            placeholder={t('search')}
            type='search'
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setLimit(20)
            }}
          />
        </label>
      </div>
      {calendar.isError && (
        <button onClick={() => calendar.refetch()}>
          {t('calendar')} · {t('retry')}
        </button>
      )}
      {work.isError && (
        <button onClick={() => work.refetch()}>
          {t('work')} · {t('retry')}
        </button>
      )}
      <div className={styles.labels}>
        <span>{t('student')}</span>
        <span>{t('next')}</span>
        <span>{t('work')}</span>
        <span>{t('tests')}</span>
      </div>
      {filtered.slice(0, limit).map((s) => {
        const next = byStudent.get(s.id)
        const name = studentName(s, locale)
        return (
          <article className={styles.row} key={s.id}>
            <button className={styles.open} onClick={() => setView({id: s.id, mode: 'card'})}>
              <StudentLabel student={s} />
            </button>
            <div className={styles.lesson}>
              {next ? (
                <>
                  <b>{dateText(next, locale)}</b>
                  <small>{next.title || next.subject || next.serviceTitle}</small>
                </>
              ) : (
                <small>{calendar.isLoading ? t('loading') : calendar.isError ? '—' : t('none')}</small>
              )}
            </div>
            <div className={styles.work}>
              <WorkButton studentId={s.id} lessonId={review.has(s.id) ? undefined : next?.id} />
            </div>
            <Link
              prefetch={false}
              href={statsUrl(teacherId, s.id)}
              target='_blank'
              rel='noopener noreferrer'
              className={styles.grade}
              aria-label={t('tests') + ' · ' + name}
            >
              <Score student={s} />
            </Link>
            <div className={styles.tools}>
              <button
                aria-label={t('write') + ' · ' + name}
                title={t('write')}
                onClick={() => chat(s.id)}
                disabled={chatBusy}
              >
                <MessageCircle size={19} />
              </button>
              <Link
                prefetch={false}
                aria-label={t('stats') + ' · ' + name}
                title={t('stats')}
                href={statsUrl(teacherId, s.id)}
                target='_blank'
                rel='noopener noreferrer'
              >
                <BarChart3 size={19} />
              </Link>
              <Link
                prefetch={false}
                aria-label={t('report') + ' · ' + name}
                title={t('report')}
                href={'/report/' + encodeURIComponent(s.id)}
                target='_blank'
                rel='noopener noreferrer'
              >
                <FileText size={19} />
              </Link>
            </div>
          </article>
        )
      })}
      {!filtered.length && <p className={styles.empty}>{t(text ? 'notFound' : pending ? 'reviewed' : 'empty')}</p>}
      {limit < filtered.length && (
        <button className={styles.more} onClick={() => setLimit((n) => n + 20)}>
          {t('more')} <ChevronRight size={16} />
        </button>
      )}
      {selected && view?.mode === 'card' && (
        <Details
          teacherId={teacherId}
          student={selected}
          event={current}
          onClose={() => setView(undefined)}
          chat={() => chat(selected.id)}
          start={() => setView({id: selected.id, mode: 'call', room: 'gw-' + crypto.randomUUID().slice(0, 12)})}
          manage={() => setView({id: selected.id, mode: 'manage'})}
        />
      )}
      {selected && view?.mode === 'call' && (
        <VideoCallModal
          defaultName={view.room ?? ''}
          initialTopic={current?.title}
          initialStudentId={selected.id}
          initialStudentIds={current ? eventStudentIds(current) : undefined}
          onClose={() => setView(undefined)}
        />
      )}
      {selected && view?.mode === 'manage' && (
        <StudentDetailModal
          teacherId={teacherId}
          studentId={selected.id}
          studentName={selected.name}
          studentNameTransliterated={selected.nameTransliterated}
          studentInitials={selected.name.slice(0, 2).toUpperCase()}
          avatarColor='#eee9ff'
          avatarTextColor='#483399'
          subject={current?.subject ?? ''}
          onClose={() => setView(undefined)}
        />
      )}
    </section>
  )
}
