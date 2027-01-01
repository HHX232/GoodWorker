'use client'

import {useLocale} from 'next-intl'
import {useSearchParams} from 'next/navigation'
import {useEffect, useRef, useState} from 'react'
import Link from 'next/link'
import {ChevronDown, Download, FileText} from 'lucide-react'
import {StudentAvatar} from './StudentAvatar'
import {average, downloadReport, studentName, studentSummary, useAssessments, type StudentProgress} from './assessment'
import {rosterText} from './rosterText'
import styles from './Assessments.module.scss'

export function Score({student}: {student: StudentProgress}) {
  const t = rosterText(useLocale())
  const recent = student.attempts.slice(0, 7).reverse()
  if (!recent.length) return <small>{t('noScores')}</small>
  return (
    <span className={styles.score} title={t('last')}>
      {recent.length > 1 && (
        <svg viewBox='0 0 64 32' width={64} height={32} aria-hidden='true'>
          <polyline
            stroke='currentColor'
            fill='none'
            strokeWidth='2'
            strokeLinejoin='round'
            points={recent
              .map(({percent}, i) => 3 + (58 * i) / (recent.length - 1) + ',' + (29 - percent * 0.26))
              .join(' ')}
          />
          <circle cx='61' cy={29 - recent[recent.length - 1].percent * 0.26} r={3} fill='currentColor' />
        </svg>
      )}
      <b>{student.attempts[0].percent}%</b>
    </span>
  )
}

export function Assessments({teacherId}: {teacherId: string}) {
  const locale = useLocale()
  const t = rosterText(locale)
  const params = useSearchParams()
  const student = params.get('student')
  const reports = params.get('reports') === '1'
  const [picked, setPicked] = useState(student ?? '')
  const [limit, setLimit] = useState(8)
  const {data, isLoading, isError, refetch} = useAssessments(teacherId)
  const block = useRef<HTMLElement>(null)
  useEffect(() => {
    if (student || reports) block.current?.scrollIntoView({block: 'start'})
  }, [student, reports])
  const active = data?.find((s) => s.id === picked)
  const graded =
    data?.filter((s) => s.attempts.length).sort((a, b) => b.attempts[0].date.localeCompare(a.attempts[0].date)) ?? []
  const rows = reports ? (data ?? []) : graded
  return (
    <section ref={block} className={styles.section} id='assessments'>
      <div className={styles.head}>
        <div>
          <h2>{t(reports ? 'reports' : 'results')}</h2>
          <small>{t('recent')}</small>
        </div>
        {!!data?.length && (
          <label className={styles.picker}>
            {active && <StudentAvatar name={studentName(active, locale)} avatarUrl={active.avatarUrl} size={28} />}
            <select value={active?.id ?? ''} aria-label={t('student')} onChange={(e) => setPicked(e.target.value)}>
              <option value=''>{t('all')}</option>
              {data.map((s) => (
                <option key={s.id} value={s.id}>
                  {studentName(s, locale)}
                </option>
              ))}
            </select>
            <ChevronDown size={18} aria-hidden />
          </label>
        )}
      </div>
      {isLoading ? (
        <p>{t('loading')}</p>
      ) : isError ? (
        <button onClick={() => refetch()}>
          {t('error')} {t('retry')}
        </button>
      ) : active ? (
        <>
          <div className={styles.summary}>
            {studentSummary(active, locale).map(([label, count]) => (
              <div key={label}>
                <small>{label}</small>
                <b>{count}</b>
              </div>
            ))}
            <Link href={'/report/' + encodeURIComponent(active.id)} target='_blank' rel='noopener noreferrer'>
              <FileText size={18} />
              {t('report')}
            </Link>
            <button onClick={() => downloadReport(active, locale)}>
              <Download size={18} /> {t('downloadSummary')}
            </button>
          </div>
          {active.attempts.length ? (
            <>
              {active.attempts.map(({title, date, percent}, i) => (
                <div className={styles.attempt} key={i}>
                  <small>{new Date(date).toLocaleDateString(locale)}</small>
                  <b>{title}</b>
                  <span className={styles.bar}>
                    <span style={{width: percent + '%'}} />
                  </span>
                  <b>{percent}%</b>
                </div>
              ))}
              {active.attempts.length === 1 && <p>{t('first')}</p>}
            </>
          ) : (
            <p>{t('emptyResults')}</p>
          )}
        </>
      ) : rows.length ? (
        <>
          <div className={styles.labels}>
            <span>{t('student')}</span>
            <span>{t('title')}</span>
            <span>{t('average')}</span>
            <span>{t('last')}</span>
          </div>
          {rows.slice(0, limit).map((s) => (
            <Link
              key={s.id}
              className={styles.row}
              prefetch={false}
              target='_blank'
              rel='noopener noreferrer'
              href={
                reports
                  ? '/report/' + encodeURIComponent(s.id)
                  : '/statistics/' +
                    encodeURIComponent(teacherId) +
                    '?student=' +
                    encodeURIComponent(s.id) +
                    '#assessments'
              }
            >
              <span className={styles.person}>
                <StudentAvatar name={studentName(s, locale)} avatarUrl={s.avatarUrl} size={34} />
                {studentName(s, locale)}
              </span>
              <span className={styles.test}>{s.attempts[0]?.title ?? '—'}</span>
              <span className={styles.mean}>{s.attempts.length ? average(s) : '—'}</span>
              <Score student={s} />
            </Link>
          ))}
          {limit < rows.length && <button onClick={() => setLimit((n) => n + 8)}>{t('more')}</button>}
        </>
      ) : (
        <p>{t(reports ? 'empty' : 'emptyResults')}</p>
      )}
    </section>
  )
}
