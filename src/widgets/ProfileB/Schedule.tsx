'use client'

import {useEffect, useState, useRef, useMemo, type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import {useQuery} from '@tanstack/react-query'
import Link from 'next/link'
import {useRouter} from 'next/navigation'
import {nanoid} from 'nanoid'
import {CalendarDays, Clock3, Flame, Check, Video, X, ChevronRight} from 'lucide-react'
import {useLocale, useTranslations} from 'next-intl'
import {useNow} from '@/_pages/TodayPage/useToday'
import {eventStudentIds} from '@/shared/helpers/calendar/eventBilling'
import {formatDateKey} from '@/shared/helpers/calendar/calendar.helpers'
import {shiftKey, type ReadingSummary} from '@/shared/lib/today/readingModel'
import type {CalendarEvent} from '@/shared/types/Calendar/calendar.types'
import {VideoCallModal} from '@/widgets/Dashboard/VideoCallModal/VideoCallModal'
import {StudentAvatar} from './StudentAvatar'
import type {Props, Person} from './Workspace'
import {WorkButton} from './Work'
import {rosterText} from './rosterText'
import {useCopy} from './copy'
import type {StudentPlanLesson} from '@/shared/lib/today/todayModel'
import {LessonPlanModal} from '@/widgets/Calendar/Modals/LessonPlanModal/LessonPlanModal'
import s from './Workspace.module.scss'
import links from './ScheduleLinks.module.scss'

type Event = CalendarEvent & {roomName?: string | null}
async function load<T>(url: string, signal: AbortSignal): Promise<T> {
  const res = await fetch(url, {signal, cache: 'no-store'})
  if (!res.ok) throw Error('Request failed')
  return res.json()
}
export function useSchedule(p: Props) {
  const now = useNow()
  const today = now ? formatDateKey(now) : ''
  const role = p.teacher ? 'teacher' : 'student'
  const query = useQuery({
    queryKey: ['profileB', 'calendar', p.teacherId],
    queryFn: ({signal}) => load<{events: Event[]}>('/api/' + role + '/calendar', signal),
    refetchOnMount: 'always',
    refetchInterval: 120000
  })
  const students = useQuery({
    queryKey: ['profileB', 'students', p.teacherId],
    enabled: p.teacher,
    queryFn: async ({signal}) => (await load<{students: Person[]}>('/api/teacher/students', signal)).students,
    staleTime: 60000
  })
  const people = useMemo(
    () => new Map((p.teacher ? students.data : p.teachers)?.map((person) => [person.id, person])),
    [p.teacher, students.data, p.teachers]
  )
  const events = useMemo(
    () =>
      (query.data?.events ?? [])
        .filter((e) => e?.date && e.noteType !== 'note' && e.status !== 'cancelled')
        .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime)),
    [query.data]
  )
  const future = (e: Event) =>
    e.status !== 'completed' && !!now && new Date((e.endDate || e.date) + 'T' + (e.endTime || '23:59')) > now
  const upcoming = events.filter(future)
  return {
    events,
    upcoming,
    next: upcoming[0],
    today,
    people,
    loading: query.isPending || !now,
    error: query.isError,
    retry: query.refetch
  }
}
type Model = ReturnType<typeof useSchedule>
function Sheet({title, close, children}: {title: string; close: () => void; children: ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null)
  const c = useCopy()
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      aria-label={title}
      ref={ref}
      className={s.sheet}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div>
        <div className={s.sectionHead}>
          <h2>{title}</h2>
          <button className={s.edit} onClick={close} aria-label={c('close')}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Streaks({p, model}: {p: Props; model: Model}) {
  const c = useCopy(),
    locale = useLocale()
  const today = model.today
  const [open, setOpen] = useState<'read' | 'lessons'>()
  const reading = useQuery({
    queryKey: ['profileB', 'reading', p.teacherId, today],
    enabled: !!today,
    queryFn: ({signal}) => load<ReadingSummary>('/api/today/reading?tz=' + new Date().getTimezoneOffset(), signal),
    staleTime: 60000
  })
  if (!today) return null
  const days = new Set(model.events.filter((e) => e.status === 'completed' && e.date <= today).map((e) => e.date))
  p.lessonTimes?.forEach((at) => days.add(formatDateKey(new Date(at))))
  const dates = Array.from({length: 7}, (_, i) => shiftKey(today, i - 6))
  let count = 0
  const offset = days.has(today) ? 0 : 1
  while (days.has(shiftKey(today, -count - offset))) count++
  const series = {
    read: reading.data?.role === 'student' ? reading.data.streak : null,
    lessons:
      model.loading || (model.error && !p.lessonTimes) ? null : {days: count, week: dates.map((d) => days.has(d))}
  }
  return (
    <div className={s.streaks}>
      {(['read', 'lessons'] as const).map(
        (key) =>
          series[key] && (
            <button key={key} className={s.flame} aria-haspopup='dialog' onClick={() => setOpen(key)}>
              <Flame key={series[key]?.days} size={22} fill='currentColor' />
              <b>{series[key]?.days}</b>
              {c(key)}
            </button>
          )
      )}
      {open && (
        <Sheet title={c(open) + ' · ' + series[open]?.days} close={() => setOpen(undefined)}>
          <div className={s.week}>
            {dates.map((day, i) => (
              <div key={day}>
                <small>{new Date(day + 'T12:00').toLocaleDateString(locale, {weekday: 'short'})}</small>
                <span data-done={series[open]?.week[i]}>
                  {series[open]?.week[i] ? <Check size={18} /> : Number(day.slice(-2))}
                </span>
              </div>
            ))}
          </div>
          <p>{c(open === 'read' ? 'readHint' : 'classHint')}</p>
          <Link href={open === 'read' ? '/files/books' : '/student-calendar'} className={s.primary}>
            {c(open === 'read' ? 'books' : 'schedule')}
          </Link>
        </Sheet>
      )}
    </div>
  )
}

function Join({event, onClose}: {event: Event; onClose: () => void}) {
  const c = useCopy(),
    v = useTranslations('videoZone'),
    router = useRouter()
  const [code, setCode] = useState(event.roomName || '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(!!event.teacherId)
  useEffect(() => {
    if (!event.teacherId) return
    const controller = new AbortController()
    load<{id?: string}>('/api/student/lesson-room?teacherId=' + encodeURIComponent(event.teacherId), controller.signal)
      .then((room) => {
        if (room.id && !controller.signal.aborted) router.push('/call/' + room.id)
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false)
      })
    return () => controller.abort()
  }, [event.teacherId, router])
  return (
    <Sheet title={c('join')} close={onClose}>
      <form
        className={s.join}
        onSubmit={async (e) => {
          e.preventDefault()
          if (busy || !code.trim()) return
          setBusy(true)
          try {
            const res = await fetch('/api/call/rooms?name=' + encodeURIComponent(code.trim()))
            const data = await res.json()
            if (data.status === 'active' && data.hasAccess) router.push('/call/' + data.id)
            else setError(data.status === 'active' ? v('errorNoAccess') : v('errorNotFound'))
          } catch {
            setError(v('errorConnection'))
          } finally {
            setBusy(false)
          }
        }}
      >
        <label>
          {c('code')}
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder={v('joinPlaceholder')} />
        </label>
        {error && <p role='alert'>{error}</p>}
        <button className={s.primary} disabled={busy || !code.trim()}>
          {v('joinBtn')}
        </button>
        <Link href='/chats' className={s.action}>
          {c('noAccess')}
        </Link>
      </form>
    </Sheet>
  )
}

function PlanDetails({
  event,
  viewerId,
  teacher,
  calendarHref,
  close
}: {
  event: Event
  viewerId: string
  teacher: boolean
  calendarHref: string
  close: () => void
}) {
  const t = useTranslations('today')
  const edit = useTranslations('calendar.createModal')
  const dashboard = useTranslations('dashboard')
  const locale = useLocale()
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [close])
  // Only the existing student endpoint can return a shared plan. Match both tutor and lesson.
  const plans = useQuery({
    queryKey: ['profileB', 'plans', viewerId, event.date],
    enabled: !teacher && !!event.teacherId,
    queryFn: ({signal}) =>
      load<{lessons: StudentPlanLesson[]}>('/api/today/plans?date=' + encodeURIComponent(event.date), signal),
    retry: 1
  })
  const plan = teacher
    ? event.lessonPlan
    : plans.data?.lessons.find((item) => item.teacherId === event.teacherId && item.id === event.id)?.lessonPlan
  const actions = [{label: teacher ? edit('editTitle') : t('actCalendar'), href: calendarHref}]
  const students = eventStudentIds(event)
  if (teacher && students.length) {
    const params = new URLSearchParams({profile: '1', lessonId: event.id})
    students.forEach((id) => params.append('studentId', id))
    actions.push({label: t('actHomework'), href: '/homework/create?' + params})
  }
  return (
    <LessonPlanModal
      isOpen
      readOnly
      onClose={close}
      plan={plan ?? null}
      eyebrow={[
        event.title || event.subject,
        new Date(event.date + 'T12:00').toLocaleDateString(locale, {day: 'numeric', month: 'long'}),
        event.startTime + '–' + event.endTime,
        teacher ? event.studentNames?.join(', ') || event.studentName : event.teacherName
      ]
        .filter(Boolean)
        .join(' · ')}
      emptyText={plans.isLoading ? dashboard('loading') : plans.isError ? t('partialError') : t('noPlan')}
      actions={actions}
    />
  )
}

export function Schedule({
  p,
  model,
  compact = false,
  onPersonal
}: {
  p: Props
  model: Model
  compact?: boolean
  onPersonal?: () => void
}) {
  const c = useCopy(),
    t = useTranslations('dashboard'),
    locale = useLocale()
  const calendarText = useTranslations('calendar')
  const [detail, showDetail] = useState<Event>()
  const [period, choose] = useState<'upcoming' | 'past' | 'days'>('upcoming')
  const [limit, more] = useState(6)
  const [call, setCall] = useState<{event: Event; room: string}>()
  const {today, next, people, events, upcoming} = model
  const calendar = p.teacher ? '/calendar/' + p.teacherId : '/student-calendar'
  const date = (day: string) =>
    day === today
      ? t('today')
      : day === shiftKey(today, 1)
        ? t('tomorrow')
        : new Date(day + 'T12:00').toLocaleDateString(locale, {day: 'numeric', month: 'short'})
  const person = (e: Event) => people.get(p.teacher ? eventStudentIds(e)[0] : e.teacherId || '')
  const title = (e: Event) => e.title || e.serviceTitle || e.subject || t('lessons')
  const eventHref = (e: Event) => calendar + (p.teacher ? '?editEvent=' : '?event=') + encodeURIComponent(e.id)
  function timeLink(e: Event, children: ReactNode) {
    return (
      <Link
        href={eventHref(e)}
        prefetch={false}
        title={p.teacher ? calendarText('createModal.editTitle') : t('calendar')}
        className={links.link}
      >
        {children}
      </Link>
    )
  }
  function subject(e: Event) {
    return (
      <button
        type='button'
        className={links.link}
        onClick={() => showDetail(e)}
        aria-haspopup='dialog'
        title={calendarText('lessonPlan.viewFullPlan')}
      >
        {title(e)}
      </button>
    )
  }
  function identity(e: Event) {
    const user = person(e)
    const name = user?.name || e.teacherName || e.studentName || e.studentNames?.[0]
    const others = eventStudentIds(e).length - 1
    const grade =
      !compact && p.teacher && !others && (user?.schoolGrade || user?.courseNumber)
        ? rosterText(locale)(user.schoolGrade ? 'grade' : 'year').replace(
            '{n}',
            String(user.schoolGrade || user.courseNumber)
          )
        : null
    const content = name ? (
      <span className={s.person}>
        <StudentAvatar name={name} avatarUrl={user?.avatarUrl} size={compact ? 32 : 42} />
        <span>
          <b>
            {name}
            {others > 0 ? ' +' + others : ''}
          </b>
          {grade && <small>{grade}</small>}
        </span>
      </span>
    ) : null
    if (!content) return null
    if (!p.teacher && e.teacherId)
      return (
        <Link
          className={links.link}
          href={'/users/' + encodeURIComponent(e.teacherId) + '?profileVariant=B'}
          prefetch={false}
        >
          {content}
        </Link>
      )
    const student = eventStudentIds(e)[0]
    if (p.teacher && student && !others)
      return (
        <Link
          className={links.link}
          href={'/report/' + encodeURIComponent(student)}
          target='_blank'
          rel='noopener noreferrer'
          prefetch={false}
        >
          {content}
        </Link>
      )
    return timeLink(e, content)
  }
  function controls(e: Event, highlight = false) {
    const ids = eventStudentIds(e)
    return (
      <div className={s.lessonTools}>
        <button
          className={highlight ? s.primary : compact ? s.soft : s.secondary}
          onClick={() => setCall({event: e, room: 'lesson-' + nanoid(12)})}
        >
          <Video size={18} />
          {c(p.teacher ? 'start' : 'join')}
        </button>
        {p.teacher && ids.length > 1 ? (
          <Link
            href={
              '/homework/create?profile=1&lessonId=' +
              encodeURIComponent(e.id) +
              '&' +
              ids.map((id) => 'studentId=' + encodeURIComponent(id)).join('&')
            }
            className={s.action}
          >
            {t('tabHomework')} · {ids.length}
          </Link>
        ) : (
          (!p.teacher || ids.length > 0) && (
            <WorkButton pupil={!p.teacher} studentId={p.teacher ? ids[0] : p.teacherId} lessonId={e.id} />
          )
        )}
      </div>
    )
  }
  function row(e: Event) {
    return (
      <div className={s.lesson} key={e.id}>
        {timeLink(
          e,
          <>
            <b>
              {e.startTime} – {e.endTime}
            </b>
            <small>{date(e.date)}</small>
          </>
        )}
        <div>{identity(e)}</div>
        {subject(e)}
        {futureSet.has(e) ? (
          controls(e)
        ) : (
          <div className={s.lessonTools}>
            {(eventStudentIds(e).length === 1 || !p.teacher) && (
              <WorkButton
                studentId={p.teacher ? eventStudentIds(e)[0] : p.teacherId}
                lessonId={e.id}
                pupil={!p.teacher}
              />
            )}
          </div>
        )}
      </div>
    )
  }
  const modal = detail ? (
    <PlanDetails
      event={detail}
      teacher={p.teacher}
      viewerId={p.teacherId}
      calendarHref={eventHref(detail)}
      close={() => showDetail(undefined)}
    />
  ) : (
    call &&
    (p.teacher ? (
      <VideoCallModal
        defaultName={call.room}
        initialStudentIds={eventStudentIds(call.event)}
        initialTopic={title(call.event)}
        onClose={() => setCall(undefined)}
      />
    ) : (
      <Join event={call.event} onClose={() => setCall(undefined)} />
    ))
  )
  if (compact)
    return next ? (
      <section className={s.next}>
        {timeLink(
          next,
          <strong>
            <Clock3 size={17} />
            {date(next.date)}, {next.startTime}
          </strong>
        )}
        {identity(next)}
        <small>{subject(next)}</small>
        {controls(next)}
        {modal && createPortal(modal, document.getElementById('modal_portal') ?? document.body)}
      </section>
    ) : null
  if (model.loading) return <p aria-busy>{t('loading')}</p>
  if (model.error && !events.length)
    return (
      <p role='alert'>
        {c('unavailable')}{' '}
        <button className={s.action} onClick={() => void model.retry()}>
          {c('retry')}
        </button>
      </p>
    )
  const futureSet = new Set(upcoming)
  const listed = period === 'past' ? events.filter((e) => !futureSet.has(e)).reverse() : upcoming
  return (
    <>
      {!p.teacher && (
        <>
          <section className={s.paper}>
            <h2>{next ? subject(next) : c('free')}</h2>
            {next ? (
              <>
                {timeLink(
                  next,
                  <b>
                    {date(next.date)}, {next.startTime} – {next.endTime}
                  </b>
                )}
                {identity(next)}
                {controls(next, true)}
              </>
            ) : (
              <Link className={s.primary} href='/teachers'>
                {c('catalog')}
              </Link>
            )}
          </section>
          <div className={s.settingRow}>
            <button type='button' className={s.action} onClick={onPersonal}>
              {c('personalOffers')}
              {p.personalCount ? ' (' + p.personalCount + ')' : ''}
              <ChevronRight size={17} />
            </button>
            <Link className={s.action} href='/student-statistics' target='_blank' rel='noopener noreferrer'>
              {t('myStats')}
            </Link>
          </div>
        </>
      )}
      <section className={s.schedule}>
        <div className={s.sectionHead}>
          <h2>{c('schedule')}</h2>
          <div className={s.tabs}>
            {(['upcoming', 'past', 'days'] as const).map((key) => (
              <button
                key={key}
                aria-pressed={period === key}
                onClick={() => {
                  choose(key)
                  more(6)
                }}
              >
                {c(key)}
              </button>
            ))}
          </div>
          <Link href={calendar} className={s.action}>
            <CalendarDays size={17} />
            {t('calendar')}
          </Link>
        </div>
        {period === 'days' ? (
          [0, 1, 2].map((n) => {
            const day = shiftKey(today, n),
              items = events.filter((e) => e.date <= day && (e.endDate || e.date) >= day)
            return (
              <div key={day}>
                <h3>{date(day)}</h3>
                {items.length ? items.map(row) : <p className={s.caption}>{c('empty')}</p>}
              </div>
            )
          })
        ) : listed.length ? (
          listed.slice(0, limit).map(row)
        ) : (
          <p className={s.caption}>{c('empty')}</p>
        )}
        {period !== 'days' && listed.length > limit && (
          <button className={s.action} onClick={() => more(limit + 12)}>
            {c('more')}
          </button>
        )}
      </section>
      {modal}
    </>
  )
}
