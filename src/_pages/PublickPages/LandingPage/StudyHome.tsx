'use client'

import {useEffect, useRef, useState, type ReactNode} from 'react'
import {useLocale, useTranslations} from 'next-intl'
import Link from 'next/link'
import Image from 'next/image'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChessKnight,
  BookOpen,
  ChevronDown,
  Search,
  Star,
  Cloud,
  CloudUpload,
  GraduationCap,
  LoaderCircle,
  Mic,
  Presentation,
  X
} from 'lucide-react'
import {todayFont} from '@/shared/lib/today/todayFont'
import {authLink} from '@/shared/lib/authReturn'
import {documentTypes} from '@/shared/lib/lecture/documentTypes'
import {useNearViewport} from '@/shared/hooks/useNearViewport'
import type {ITeacherListItem} from '@/features/services/TeacherService.service'
import {ProfileAvatar} from '@/shared/ui/ProfileAvatar/ProfileAvatar'
import {formatPrice} from '@/shared/utils/currencyConverter'
import {ToolShowcase, useNoteActions, useQuizFile, useTaskLabels, type Access} from './TaskHome'
import type {Audience, SectionId} from './audience'
import PromoVideo from './PromoVideo'
import {studyCopy} from './studyCopy'
import {QuizPicker} from '@/widgets/TopicQuiz/QuizPicker'
import s from './StudyHome.module.scss'

const noteFormats = ['.pdf', 'audio/*', '.m4a', '.mp3', '.wav', ...documentTypes.map((type) => '.' + type.ext)].join(
  ','
)

function useStudyCopy() {
  const locale = useLocale()
  return studyCopy[locale as keyof typeof studyCopy] ?? studyCopy.en
}

type Subject = {slug: string; name: string}
const examSubjects = [
  'math',
  'russian',
  'english',
  'physics',
  'chemistry',
  'biology',
  'history',
  'social-studies',
  'german',
  'french'
]

function TutorSearch({subjects}: {subjects: Subject[]}) {
  const copy = useStudyCopy()
  const labels = useTaskLabels()
  const locale = useLocale()
  const [subject, setSubject] = useState('')
  const exams = examSubjects.flatMap((slug) => subjects.filter((item) => item.slug === slug)).slice(0, 3)
  const shortcuts = locale === 'ru' && exams.length ? exams : subjects.slice(0, 3)
  return (
    <section className={s.hero}>
      <div className={s.intro}>
        <h1>
          {copy.title}{' '}
          <span>
            {copy.accent}
            <svg aria-hidden='true' viewBox='0 0 405 18' preserveAspectRatio='none'>
              <path
                d='M4 13 Q175 -3 401 9 M68 16 Q213 5 355 12'
                fill='none'
                stroke='currentColor'
                strokeWidth='5'
                strokeLinecap='round'
              />
            </svg>
          </span>
        </h1>
        <p className={s.lead}>{copy.lead}</p>
        <div className={s.search} role='search' aria-label={labels.find}>
          <label>
            <BookOpen size={22} aria-hidden />
            <select aria-label={labels.subject} value={subject} onChange={(event) => setSubject(event.target.value)}>
              <option value=''>{subjects.length ? labels.subject : copy.all}</option>
              {subjects.map(({slug, name}) => (
                <option key={slug} value={slug}>
                  {name}
                </option>
              ))}
            </select>
            <ChevronDown size={18} aria-hidden />
          </label>
          <Link
            className={s.primary}
            href={subject ? '/teachers/' + subject : '/teachers'}
            prefetch={false}
            aria-label={labels.find}
          >
            <Search size={20} aria-hidden />
            {copy.search}
          </Link>
        </div>
        <nav className={s.exams} aria-label={labels.subject}>
          {locale === 'ru' && exams.length > 0 && <span>ЦЭ и ЦТ</span>}
          {shortcuts.map(({slug, name}) => (
            <Link key={slug} prefetch={false} href={'/teachers/' + slug}>
              {name}
            </Link>
          ))}
          <Link prefetch={false} href='/teachers'>
            {copy.all}
            <ArrowUpRight size={16} aria-hidden />
          </Link>
        </nav>
      </div>
      <div className={s.art} aria-hidden='true'>
        <svg className={s.ink} viewBox='0 0 540 360' fill='none' strokeLinecap='round' strokeLinejoin='round'>
          <path stroke='#ffb512' strokeWidth='6' d='M74 107l-31 -5M84 83L60 57M109 69l-6-28' />
          <g stroke='currentColor' strokeWidth='3.5'>
            <path d='M397 103l92-39-29 77-18-27-45-11M489 64l-47 50-8 25-6-28' />
            <path strokeDasharray='7 9' d='M422 140q-6 24 31 33c55 12 77-19 59-28-20-10-47 31 16 53' />
          </g>
          <path d='M39 184q1 23 23 25-21 2-23 23-2-21-23-23 21-2 23-25' fill='#ffbe21' />
        </svg>
        <Image src='/promo/tutor-c.webp' width={1104} height={736} alt='' unoptimized priority />
      </div>
    </section>
  )
}

function Notes({access}: {access: Access}) {
  const {picker, openPicker, busy, error, processFiles, blocked, start, starting, startingLabel, t} = useNoteActions(access)
  const copy = useStudyCopy()
  const labels = useTaskLabels()
  const working = busy || starting
  const [dragging, setDragging] = useState(false)
  return (
    <section
      className={s.notes}
      aria-busy={working}
      data-drag={dragging}
      onDragOver={(event) => {
        event.preventDefault()
        if (!blocked && !working && event.dataTransfer.types.includes('Files')) setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        if (!working && !blocked) void processFiles(event.dataTransfer.files)
      }}
    >
      <div className={s.shortcut}>
        <h2 className={s.itemTitle}>{copy.notes}</h2>
        <input
          ref={picker}
          hidden
          multiple
          type='file'
          accept={noteFormats}
          onChange={(event) => void processFiles(event.target.files)}
        />
        <div className={s.noteActions}>
          {blocked ? (
            <Link href={authLink('/login', '/lecture')} prefetch={false} title={copy.used}>
              {t.login}
            </Link>
          ) : (
            <button type='button' title={copy.formats} disabled={working} onClick={openPicker}>
              {busy ? (
                <LoaderCircle className={s.spinner} size={18} aria-hidden />
              ) : (
                <CloudUpload size={19} aria-hidden />
              )}
              {busy ? t.busy : dragging ? copy.drop : copy.upload}
            </button>
          )}
          <button type='button' onClick={start} disabled={working}>
            <Mic size={18} aria-hidden />
            {starting ? startingLabel : labels.record}
          </button>
        </div>
      </div>
      {error && !blocked && (
        <p className={s.error} role='alert'>
          {error}
        </p>
      )}
    </section>
  )
}

function FileQuiz() {
  const labels = useTaskLabels()
  const copy = useStudyCopy()
  const {input, file, error, accept, select, open, clear} = useQuizFile(labels)
  const [dragging, setDragging] = useState(false)
  return (
    <div
      className={s.file}
      data-drag={dragging}
      onDragOver={(event) => {
        event.preventDefault()
        if (event.dataTransfer.types.includes('Files')) setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        select(event.dataTransfer.files)
      }}
    >
      <input
        hidden
        ref={input}
        type='file'
        accept={accept}
        onChange={(event) => {
          select(event.target.files)
          event.target.value = ''
        }}
      />
      <button type='button' className={s.shortcut} onClick={open} title={file?.name ?? 'PDF · DOCX · TXT · ODT · RTF'}>
        <span className={s.itemTitle}>{copy.file}</span>
        {file && <span className={s.filename}>{file.name}</span>}
        <span className={s.go}>
          {file ? labels.test : dragging ? copy.drop : copy.pick}
          <ArrowRight aria-hidden />
        </span>
      </button>
      {file && (
        <button className={s.remove} type='button' aria-label={copy.remove} onClick={clear}>
          <X size={18} />
        </button>
      )}
      {error && (
        <p className={s.error} role='alert'>
          {copy.invalid}
        </p>
      )}
    </div>
  )
}

function Shortcuts({access}: {access: Access}) {
  const copy = useStudyCopy()
  const [practicing, setPracticing] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <div className={s.shortcuts}>
      <button
        className={s.shortcut + ' ' + s.practice}
        type='button'
        aria-haspopup='dialog'
        onClick={() => {
          setPracticing(true)
          dialog.current?.showModal()
        }}
      >
        <span className={s.itemTitle}>{copy.ready}</span>
        <span className={s.go}>
          {copy.choose}
          <ArrowRight aria-hidden />
        </span>
      </button>
      <Notes access={access} />
      <FileQuiz />
      <dialog
        ref={dialog}
        className={s.dialog}
        aria-labelledby='study-title'
        onClose={() => setPracticing(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close()
        }}
      >
        <div className={s.sheet}>
          <button type='button' className={s.close} aria-label={copy.close} onClick={() => dialog.current?.close()}>
            <X size={21} />
          </button>
          {practicing && <QuizPicker />}
        </div>
      </dialog>
    </div>
  )
}

function TutorList() {
  const copy = useStudyCopy()
  const locale = useLocale()
  const t = useTranslations('TeacherCard')
  const [ref, near] = useNearViewport<HTMLElement>()
  const [teachers, setTeachers] = useState<ITeacherListItem[]>([])
  useEffect(() => {
    if (!near) return
    const controller = new AbortController()
    fetch('/api/teachers?limit=6&page=1', {signal: controller.signal})
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => setTeachers(data?.teachers ?? []))
      .catch(() => {})
    return () => controller.abort()
  }, [near])
  return (
    <section className={s.catalog} ref={ref}>
      <div className={s.heading}>
        <h2>{copy.tutors}</h2>
        <Link prefetch={false} href='/teachers'>
          {copy.all}
          <ArrowRight size={19} aria-hidden />
        </Link>
      </div>
      {teachers.length > 0 && (
        <div className={s.profiles}>
          {teachers.map((teacher) => {
            const name = locale === 'ru' ? teacher.name : teacher.nameTransliterated || teacher.name
            const subjects = teacher.categories
              .map(
                ({category}) =>
                  category.translations.find((item) => item.langCode === locale)?.name || category.translations[0]?.name
              )
              .filter(Boolean)
              .join(' · ')
            return (
              <Link key={teacher.id} href={'/users/' + teacher.id} prefetch={false}>
                <ProfileAvatar src={teacher.avatarUrl} name={name} size={66} className={s.avatar} />
                <div>
                  <strong>{name}</strong>
                  <p>{subjects}</p>
                  <div className={s.facts}>
                    {teacher.avgRating !== null && (
                      <span>
                        <Star aria-hidden size={15} />
                        {teacher.avgRating.toFixed(1)}
                      </span>
                    )}
                    {teacher.minPrice !== null &&
                      t('priceFrom', {price: formatPrice(teacher.minPrice, teacher.minPriceCurrency ?? 'BYN')})}
                  </div>
                </div>
                <ArrowUpRight size={18} aria-hidden />
              </Link>
            )
          })}
        </div>
      )}
    </section>
  )
}

type Props = {subjects: Subject[]; access: Access; sections: Record<SectionId, ReactNode>; audience: Audience | null}

export default function StudyHome({access, subjects, sections, audience}: Props) {
  const labels = useTaskLabels()
  const copy = useStudyCopy()
  const [tool, setTool] = useState(0)
  return (
    <main className={s.study + ' ' + todayFont.variable} data-study-home>
      <TutorSearch subjects={subjects} />
      <Shortcuts access={access} />
      <nav className={s.links} aria-label={labels.tools}>
        <a href="#board-preview" onClick={event => {
          event.preventDefault()
          setTool(0)
          requestAnimationFrame(() => {
            const preview = document.getElementById('board-preview')
            preview?.querySelector('button[aria-pressed="true"]')?.scrollIntoView({block: 'nearest', inline: 'nearest'})
            preview?.scrollIntoView({block: 'start'})
          })
        }}>
          <Presentation size={20} aria-hidden />
          {copy.board}
        </a>
        <Link prefetch={false} href='/calendar'>
          <CalendarDays size={20} aria-hidden />
          {labels.calendar}
        </Link>
        <Link prefetch={false} href='/files'>
          <Cloud size={21} aria-hidden />
          {labels.files}
        </Link>
        <Link prefetch={false} href='/workflows-list'>
          <GraduationCap size={22} aria-hidden />
          {copy.courses}
        </Link>
        <Link prefetch={false} href='/chess'>
          <ChessKnight size={20} aria-hidden />
          {labels.chess}
        </Link>
      </nav>
      <TutorList />
      <div className={s.promo}>
        <PromoVideo defaultRole={audience === 'teacher' ? 'teachers' : 'students'} />
      </div>
      <section id="board-preview" className={s.tools}>
        <h2>{labels.tools}</h2>
        <ToolShowcase labels={labels} sections={sections} selection={[tool, setTool]} />
      </section>
    </main>
  )
}
