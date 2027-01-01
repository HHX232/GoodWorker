'use client'

import type {CalendarEvent} from '@/shared/types/Calendar/calendar.types'
import {useState} from 'react'
import {useQuery} from '@tanstack/react-query'
import {useSession} from 'next-auth/react'
import {useLocale, useTranslations} from 'next-intl'
import {ChevronRight, Files, FolderOpen, Plus, FilePenLine} from 'lucide-react'
import Link from 'next/link'
import {useWorkCopy} from './workCopy'
import s from './Work.module.scss'

type Status = 'PENDING' | 'IN_PROGRESS' | 'SUBMITTED' | 'REVIEWED'
type Entry = {
  id: string
  studentId: string
  homeworkId: string
  title: string
  dueAt: string | null
  teacherName: string
  status: Status
  grade: number | null
  recipients: number
  pair: boolean
  folderId: string | null
  fileStatus: 'SUBMITTED' | 'REVISION' | 'REVIEWED' | null
  lessonId: string | null
}
export type Template = {id: string; title: string}
type Data = {items: Entry[]; drafts: Template[]; canStore: boolean}

export function useWork(enabled = true) {
  const {data: session} = useSession()
  return useQuery<Data>({
    queryKey: ['profile-work', session?.user?.id],
    enabled: enabled && !!session?.user?.id,
    staleTime: 20_000,
    refetchOnWindowFocus: true,
    queryFn: async ({signal}) => {
      const res = await fetch('/api/homework/profile', {cache: 'no-store', signal})
      if (!res.ok) throw new Error('Homework unavailable')
      return res.json()
    }
  })
}

export function templatesOf(data: Data) {
  const unique = new Map<string, Template>()
  for (const row of data.items) unique.set(row.homeworkId, {id: row.homeworkId, title: row.title})
  return [...unique.values()]
}

function createHref(studentId?: string, lessonId?: string, template?: string) {
  const params = new URLSearchParams({profile: '1'})
  if (studentId) params.set('studentId', studentId)
  if (lessonId) params.set('lessonId', lessonId)
  if (template) params.set('template', template)
  return '/homework/create?' + params
}

function useLabels() {
  const t = useTranslations('homework')
  const w = useWorkCopy()
  return {
    PENDING: t('statusPending'),
    IN_PROGRESS: t('statusInProgress'),
    SUBMITTED: w('submitted'),
    REVIEWED: t('statusReviewed'),
    REVISION: w('revision')
  }
}

const folderHref = (folderId: string) => '/files?folder=' + encodeURIComponent(folderId)
const pending = (a: Entry) => a.status === 'PENDING' || a.status === 'IN_PROGRESS'
const review = (a: Entry) => a.status === 'SUBMITTED' || a.fileStatus === 'SUBMITTED'
const needsWork = (a: Entry) => pending(a) || a.fileStatus === 'REVISION'
const priority = (a: Entry, pupil: boolean) => (pupil ? Number(!needsWork(a)) : Number(!review(a)))
const fileFirst = (a: Entry, pupil: boolean) => a.folderId && a.fileStatus === (pupil ? 'REVISION' : 'SUBMITTED')

export function WorkButton({
  studentId,
  lessonId,
  pupil = false
}: {
  studentId: string
  lessonId?: string
  pupil?: boolean
}) {
  const {data, isError} = useWork()
  const w = useWorkCopy()
  const labels = useLabels()
  if (!data)
    return isError ? (
      <Link className={s.action} href={pupil ? '/homework' : createHref(studentId, lessonId)}>
        {w(pupil ? 'homework' : 'assign')}
      </Link>
    ) : null
  const rows = data.items.filter((a) => a.studentId === studentId && (!lessonId || lessonId === a.lessonId))
  const item = rows.find(pupil ? needsWork : review) ?? rows[0]
  if (!item)
    return pupil ? null : (
      <Link className={s.assign} href={createHref(studentId, lessonId)}>
        <Plus size={16} />
        {w('assign')}
      </Link>
    )
  const label = priority(item, pupil) === 0 ? w(pupil ? 'do' : 'check') : labels[item.status]
  return (
    <Link
      className={s.action}
      title={item.title}
      prefetch={false}
      href={fileFirst(item, pupil) ? folderHref(item.folderId!) : '/homework/' + item.id}
    >
      {label}
    </Link>
  )
}

function Progress({rows}: {rows: Entry[]}) {
  const labels = useLabels()
  const status: Status[] = ['REVIEWED', 'SUBMITTED', 'IN_PROGRESS', 'PENDING']
  const counts = status.map((key) => ({key, n: rows.filter((a) => a.status === key).length})).filter((c) => c.n)
  return (
    <div className={s.progress}>
      <div className={s.track} aria-hidden>
        {counts.map((c) => (
          <i key={c.key} data-state={c.key} style={{flex: c.n}} />
        ))}
      </div>
      <div className={s.legend}>
        {counts.map((c) => (
          <span className={s.state} key={c.key} data-state={c.key}>
            {labels[c.key]} <b>{c.n}</b>
          </span>
        ))}
      </div>
    </div>
  )
}

function WorkList({
  studentId,
  lessonId,
  lessons = []
}: {
  studentId?: string
  lessonId?: string
  lessons?: CalendarEvent[]
}) {
  const {data, isError, refetch} = useWork()
  const labels = useLabels()
  const t = useTranslations('homework')
  const w = useWorkCopy()
  const locale = useLocale()
  const [limit, setLimit] = useState(10)
  const pupil = !studentId
  const rows = (data?.items ?? [])
    .filter((a) => pupil || a.studentId === studentId)
    .sort((a, b) => priority(a, pupil) - priority(b, pupil) || (a.dueAt || 'z').localeCompare(b.dueAt || 'z'))
  const events = new Map(lessons.map((event) => [event.id, event]))
  const format = new Intl.DateTimeFormat(locale, {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'})
  return (
    <section className={s.list}>
      <div className={s.top}>
        {studentId ? (
          <>
            <h3>{w('homework')}</h3>
            <Link className={s.primary} href={createHref(studentId, lessonId)}>
              <Plus size={17} />
              {w('assign')}
            </Link>
          </>
        ) : (
          <>
            {rows.length > 0 && <Progress rows={rows} />}
            <Link className={s.assign} href='/files'>
              <Files size={18} />
              {w('files')}
            </Link>
          </>
        )}
      </div>
      {isError ? (
        <p role='alert'>
          {w('error')}{' '}
          <button className={s.action} onClick={() => refetch()}>
            {w('retry')}
          </button>
        </p>
      ) : !data ? (
        <p aria-busy>…</p>
      ) : !rows.length ? (
        <p>{t('empty')}</p>
      ) : (
        <>
          {studentId && <Progress rows={rows} />}
          {rows.slice(0, limit).map((a, i) => {
            const event = a.lessonId ? events.get(a.lessonId) : undefined
            const date = event && new Date(event.date + 'T' + (event.startTime || '00:00'))
            const first = i === 0 && priority(a, pupil) === 0
            return (
              <article className={first ? s.focus : s.task} key={a.id}>
                <Link href={'/homework/' + a.id} className={s.open} prefetch={false}>
                  <FilePenLine size={19} />
                  <span className={s.body}>
                    {event && date && Number.isFinite(date.getTime()) && (
                      <small className={s.topic}>
                        {format.format(date)} · {event.title}
                      </small>
                    )}
                    <b>{a.title}</b>
                    {pupil && <small>{a.teacherName}</small>}
                    {a.recipients > 1 && <small>{w(a.pair ? 'pair' : 'group')}</small>}
                    {a.dueAt && (
                      <small>
                        {t('dueLabel')} · {format.format(new Date(a.dueAt))}
                      </small>
                    )}
                  </span>
                  <span className={s.state} data-state={a.status}>
                    {labels[a.status]} {a.grade != null && a.grade + '/10'}
                  </span>
                  {first ? <span className={s.primary}>{w(pupil ? 'do' : 'check')}</span> : <ChevronRight size={17} />}
                </Link>
                {a.folderId && (
                  <Link className={s.folder} href={folderHref(a.folderId)} prefetch={false}>
                    <FolderOpen size={16} />
                    {a.fileStatus ? w('answerFile') : w(pupil ? 'upload' : 'answers')}
                    {a.fileStatus && (
                      <span className={s.state} data-state={a.fileStatus}>
                        {labels[a.fileStatus]}
                      </span>
                    )}
                  </Link>
                )}
              </article>
            )
          })}
          {rows.length > limit && (
            <button className={s.action} onClick={() => setLimit((n) => n + 10)}>
              {w('showMore')}
            </button>
          )}
        </>
      )}
    </section>
  )
}

export function StudentWork({studentId, lessonId}: {studentId: string; lessonId?: string}) {
  return <WorkList studentId={studentId} lessonId={lessonId} />
}
export function Homework({lessons}: {lessons?: CalendarEvent[]}) {
  return <WorkList lessons={lessons} />
}

export function Templates() {
  const {data, isError, refetch} = useWork()
  const w = useWorkCopy()
  const [limit, setLimit] = useState(5)
  const recent = data ? templatesOf(data) : []
  const row = (item: Template) => (
    <Link className={s.template} href={createHref(undefined, undefined, item.id)} key={item.id} prefetch={false}>
      <FilePenLine size={18} />
      <b>{item.title}</b>
      <span>{w('reuse')}</span>
      <ChevronRight size={16} />
    </Link>
  )
  return (
    <section className={s.list}>
      <div className={s.top}>
        <h2>{w('templates')}</h2>
        <Link href={createHref() + '&draft=1'} className={s.primary}>
          <Plus size={17} />
          {w('newTemplate')}
        </Link>
      </div>
      <p>{w('help')}</p>
      {isError ? (
        <button className={s.action} onClick={() => refetch()}>
          {w('retry')}
        </button>
      ) : !data ? (
        <p aria-busy>…</p>
      ) : (
        <>
          {data.drafts.map(row)}
          {!!recent.length && (
            <details className={s.history}>
              <summary>
                {w('assigned')} · {recent.length}
              </summary>
              {recent.slice(0, limit).map(row)}
              {recent.length > limit && (
                <button className={s.action} onClick={() => setLimit((n) => n + 5)}>
                  {w('showMore')}
                </button>
              )}
            </details>
          )}
        </>
      )}
    </section>
  )
}
