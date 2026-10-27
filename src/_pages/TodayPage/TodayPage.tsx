'use client'

import { initialsOf, localDateKey, minutesUntil, type TodayDay, type TodayItem, type TodayRole } from '@/shared/lib/today/todayModel'
import { LessonPlanModal, type LessonPlanAction } from '@/widgets/Calendar/Modals/LessonPlanModal/LessonPlanModal'
import { CalendarTaskCreateModal } from '@/widgets/Calendar/Modals/CalendarTaskCreateModal/CalendarTaskCreateModal'
import {
  ArrowRight, BookOpen, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, FolderClock, GraduationCap, MessageCircle, Plus, RotateCw, X,
} from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useSyncExternalStore } from 'react'
import styles from './TodayPage.module.scss'
import { useToday } from './useToday'
import { DevPaletteTab } from './DevPaletteTab'
import { usePalette } from '@/shared/lib/today/todayPalette'
import { todayFont } from '@/shared/lib/today/todayFont'
import type { LessonPlan } from '@/shared/types/Calendar/calendar.types'

// глобальный reset ставит font-family: var(--font-main) каждому тегу — на странице подменяем переменную (см. .page)

const AD_KEY = 'gw-today-storage-ad'
const WEEK_MS = 7 * 24 * 60 * 60 * 1000

const parseKey = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const shiftDay = (key: string, delta: number) => {
  const d = parseKey(key)
  d.setDate(d.getDate() + delta)
  return localDateKey(d)
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

interface Props {
  role: TodayRole
}

/** Что открыто в модалке урока: урок из ленты или человек слева (его ближайший план). */
type Open = { item: string } | { person: string }

export function TodayPage({ role }: Props) {
  const t = useTranslations('today')
  const locale = useLocale()
  const [picked, setPicked] = useState<string | null>(null)
  const { day, now, loading, partialError, retry, toggleTask, savePlan, addTask } = useToday(role, picked ?? undefined)
  const [open, setOpen] = useState<Open | null>(null)
  const [creating, setCreating] = useState(false)
  const palette = usePalette()
  const router = useRouter()

  const today = now ? localDateKey(now) : null
  const date = picked ?? today
  const isToday = date === today
  const calendarHref = role === 'teacher' ? '/calendar' : '/student-calendar'

  const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, o).format(d)
  const dateObj = date ? parseKey(date) : null

  // урок модалки — из пересобранного дня, поэтому план после сохранения свежий
  const lesson = lessonOf(open, day)
  const openChat = async (otherId: string) => {
    try {
      const r = await fetch('/api/chat/conversations', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ otherId }),
      })
      const data = await r.json().catch(() => null)
      router.push(r.ok && data?.conversation?.id ? `/chats?conversationId=${data.conversation.id}` : '/chats')
    } catch {
      router.push('/chats')
    }
  }
  const lessonActions = !lesson ? [] : ([
    role === 'teacher'
      ? lesson.personId && { label: t('actHomework'), icon: <BookOpen size={15} aria-hidden />, href: `/homework/create?studentId=${lesson.personId}` }
      : { label: t('actMyHomework'), icon: <BookOpen size={15} aria-hidden />, href: '/homework' },
    lesson.personId && { label: t(role === 'teacher' ? 'actChatStudent' : 'actChatTeacher'), icon: <MessageCircle size={15} aria-hidden />, onClick: () => void openChat(lesson.personId!) },
    { label: t('actCalendar'), icon: <CalendarDays size={15} aria-hidden />, href: calendarHref },
  ] as (LessonPlanAction | '' | undefined)[]).filter((a): a is LessonPlanAction => !!a)
  const eyebrow = lesson && [
    lesson.date && fmt(parseKey(lesson.date), { day: 'numeric', month: 'long' }),
    lesson.start && (lesson.end ? `${lesson.start}–${lesson.end}` : lesson.start),
    lesson.person,
  ].filter(Boolean).join(' · ')

  return (
    <div className={`${styles.page} ${todayFont.variable}`} data-palette={palette}>
      <div className={styles.shell}>
        {/* ── левая колонка: люди + мини-календарь ── */}
        <aside className={styles.left}>
          <section className={styles.people} aria-labelledby='today-people'>
            <div className={styles.blockHead}>
              <h2 id='today-people' className={styles.blockTitle}>{t(role === 'teacher' ? 'peopleTeacher' : 'peopleStudent')}</h2>
            </div>
            {!day ? (
              <div className={styles.peopleList}>{[0, 1, 2].map(i => <div key={i} className={`${styles.skel} ${styles.skelPerson}`} />)}</div>
            ) : day.people.length === 0 ? (
              <p className={styles.muted}>{t(role === 'teacher' ? 'noPeopleTeacher' : 'noPeopleStudent')}</p>
            ) : (
              <ul className={styles.peopleList}>
                {day.people.map(p => (
                  <li key={p.id}>
                    <button type='button' className={styles.person} onClick={() => setOpen({ person: p.id })} aria-haspopup='dialog'>
                      <Avatar name={p.name} initials={p.initials} url={p.avatarUrl} bg={p.avatarColor} fg={p.avatarTextColor} />
                      <span className={styles.personText}>
                        <span className={styles.personName}>{p.name}</span>
                        {p.todayLessonAt ? (
                          <span className={styles.personLesson}>{t('lessonAt', { time: p.todayLessonAt })}</span>
                        ) : p.plan ? (
                          <span className={styles.personSub}>{t('planOn', { date: fmt(parseKey(p.plan.date), { day: 'numeric', month: 'short' }) })}</span>
                        ) : null}
                      </span>
                      <ChevronRight size={16} className={styles.personChevron} aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <MiniCalendar
            today={today}
            selected={date}
            lessonDates={day?.lessonDates ?? []}
            onPick={key => setPicked(key === today ? null : key)}
            locale={locale}
          />
        </aside>

        {/* ── центр: день и лента ── */}
        <main className={styles.center}>
          <header className={styles.dayHead}>
            <div className={styles.dayTitles}>
              <h1 className={styles.title}>
                {isToday || !dateObj ? t('title') : cap(fmt(dateObj, { weekday: 'long' }))}
              </h1>
              <div className={styles.dateRow}>
                <span className={styles.bigDate}>
                  {dateObj ? cap(fmt(dateObj, isToday ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long' })) : ' '}
                </span>
                <span className={styles.dayNav}>
                  <button type='button' className={styles.roundBtn} aria-label={t('prevDay')} disabled={!date}
                    onClick={() => date && setPicked(shiftDay(date, -1))}>
                    <ChevronLeft size={16} />
                  </button>
                  <button type='button' className={styles.roundBtn} aria-label={t('nextDay')} disabled={!date}
                    onClick={() => date && setPicked(shiftDay(date, 1))}>
                    <ChevronRight size={16} />
                  </button>
                  {!isToday && date && (
                    <button type='button' className={styles.todayBtn} onClick={() => setPicked(null)}>{t('backToToday')}</button>
                  )}
                </span>
              </div>
            </div>
            {role === 'teacher' && (
              <button type='button' className={styles.plus} onClick={() => setCreating(true)} aria-label={t('addTask')} title={t('addTask')}>
                <Plus size={22} strokeWidth={2.2} />
              </button>
            )}
          </header>

          {day && day.totalCount > 0 && (
            <div className={styles.progress}>
              <span className={styles.progressText}>{t('progress', { done: day.doneCount, total: day.totalCount })}</span>
              <span className={styles.progressBar} aria-hidden>
                <span style={{ transform: `scaleX(${day.doneCount / day.totalCount})` }} />
              </span>
            </div>
          )}

          {loading && !day ? (
            <ol className={styles.feed} aria-busy='true'>
              {[0, 1, 2, 3].map(i => (
                <li key={i} className={styles.row}>
                  <span className={styles.gutter}><span className={styles.dash} /></span>
                  <div className={`${styles.skel} ${styles.skelItem}`} />
                </li>
              ))}
            </ol>
          ) : day && day.items.length === 0 ? (
            <div className={styles.empty}>
              <EmptyArt />
              <p className={styles.emptyTitle}>{t(isToday ? 'emptyToday' : 'emptyDay')}</p>
              <p className={styles.muted}>{t('emptyHint')}</p>
              {role === 'teacher'
                ? <button type='button' className={styles.primaryBtn} onClick={() => setCreating(true)}>{t('addTask')}</button>
                : <Link href={calendarHref} className={styles.primaryBtn}>{t('openCalendar')}</Link>}
            </div>
          ) : day ? (
            <ol className={styles.feed}>
              {day.items.map(item => (
                <li key={item.id} className={styles.row}>
                  <span className={styles.gutter} aria-hidden>
                    {item.done ? <Check size={16} strokeWidth={2.6} className={styles.tick} /> : <span className={styles.dash} />}
                  </span>
                  <ItemCard item={item} role={role} onToggle={() => toggleTask(item.sourceId)} onOpen={() => setOpen({ item: item.id })} />
                </li>
              ))}
            </ol>
          ) : null}

          {partialError && (
            <div className={styles.partial} role='status'>
              <span>{t('partialError')}</span>
              <button type='button' className={styles.textBtn} onClick={() => void retry()} disabled={loading}>
                <RotateCw size={14} aria-hidden /> {t('retry')}
              </button>
            </div>
          )}
        </main>

        {/* ── правая колонка: часы + реклама хранилища ── */}
        <aside className={styles.right}>
          <section className={styles.clock} aria-live='off'>
            <div className={styles.clockTime}>
              <time dateTime={now?.toISOString()}>{now ? fmt(now, { hour: '2-digit', minute: '2-digit', hour12: false }) : '--:--'}</time>
            </div>
            <div className={styles.clockDate}>{now ? cap(fmt(now, { weekday: 'long', day: 'numeric', month: 'long' })) : ' '}</div>
            {now && isToday && day && <NextLesson day={day} now={now} />}
          </section>
          <StorageAd role={role} />
        </aside>
      </div>

      <LessonPlanModal
        isOpen={!!lesson}
        onClose={() => setOpen(null)}
        plan={lesson?.plan ?? null}
        readOnly={role === 'student'}
        onSave={role === 'teacher' && lesson?.eventId ? plan => savePlan(lesson.eventId!, plan) : undefined}
        eyebrow={eyebrow || undefined}
        actions={lessonActions}
        emptyText={lesson ? t('noPlan') : undefined}
      />
      {role === 'teacher' && (
        <CalendarTaskCreateModal
          isOpen={creating}
          onClose={() => setCreating(false)}
          onSave={async task => {
            if (await addTask({ ...task, dueDate: task.dueDate || date || undefined })) setCreating(false)
          }}
        />
      )}
      <DevPaletteTab value={palette} />
    </div>
  )
}

interface OpenLesson {
  eventId?: string
  plan: LessonPlan | null
  personId?: string
  person?: string
  date?: string
  start?: string
  end?: string
}

function lessonOf(open: Open | null, day: TodayDay | null): OpenLesson | null {
  if (!open || !day) return null
  if ('item' in open) {
    const i = day.items.find(x => x.id === open.item)
    return i ? { eventId: i.sourceId, plan: i.lessonPlan ?? null, personId: i.personId, person: i.person, date: day.date, start: i.start, end: i.end } : null
  }
  const p = day.people.find(x => x.id === open.person)
  if (!p) return null
  return { eventId: p.plan?.eventId, plan: p.plan?.lessonPlan ?? null, personId: p.id, person: p.name, date: p.plan?.date, start: p.plan?.startTime }
}

function NextLesson({ day, now }: { day: TodayDay; now: Date }) {
  const t = useTranslations('today')
  const hasLessons = day.items.some(i => i.kind === 'lesson')
  if (!hasLessons) return null
  if (!day.nextLessonStart) return <p className={styles.clockNext}><Clock3 size={15} aria-hidden />{t('clockNoMore')}</p>
  const left = minutesUntil(day.nextLessonStart, now)
  const h = Math.floor(left / 60)
  return (
    <p className={`${styles.clockNext} ${styles.clockNextSoon}`}>
      <Clock3 size={15} aria-hidden />
      {h > 0 ? t('clockNextHours', { h, m: left % 60 }) : t('clockNextMinutes', { m: left })}
    </p>
  )
}

const KIND_ICON = { lesson: GraduationCap, homework: BookOpen, deadline: FolderClock } as const

function ItemCard({ item, role, onToggle, onOpen }: { item: TodayItem; role: TodayRole; onToggle: () => void; onOpen: () => void }) {
  const t = useTranslations('today')
  const cls = `${styles.item} ${item.done ? styles.itemDone : ''} ${item.overdue ? styles.itemOverdue : ''}`

  const status =
    item.kind === 'homework' ? (role === 'teacher' ? t(item.done ? 'hwReviewed' : 'hwToReview') : item.done ? t('hwSubmitted') : null)
    : item.kind === 'deadline' ? (role === 'teacher' ? t(item.done ? 'deadlineAllIn' : 'deadlineWaiting') : item.done ? t('hwSubmitted') : null)
    : null
  const time = item.kind === 'lesson'
    ? item.start && (item.end ? `${item.start} — ${item.end}` : item.start)
    : item.start && t('dueAt', { time: item.start })
  const list = item.checklist ?? []

  const body = (
    <>
      {item.kind === 'task' ? (
        <button
          type='button'
          role='checkbox'
          aria-checked={item.done}
          aria-label={t(item.done ? 'markUndone' : 'markDone')}
          className={`${styles.icon} ${styles.check}`}
          onClick={onToggle}
          disabled={role !== 'teacher'}
        >
          {item.done && <Check size={16} strokeWidth={2.8} />}
        </button>
      ) : (
        <span className={styles.icon} aria-hidden>
          {(() => { const I = KIND_ICON[item.kind]; return <I size={17} strokeWidth={1.9} /> })()}
        </span>
      )}
      <span className={styles.itemMain}>
        <span className={styles.itemTop}>
          <span className={styles.itemTitle}>{item.title}</span>
          {time && <span className={styles.itemTime}>{time}</span>}
        </span>
        <span className={styles.itemMeta}>
          <span>{t(`kind_${item.kind}`)}</span>
          {status && <span>· {status}</span>}
          {item.overdue && <span className={styles.badge}>{t('overdue')}</span>}
        </span>
        {item.description && <span className={styles.itemDesc}>{item.description}</span>}
        {list.length > 0 && (
          <span className={styles.checklist}>
            {list.slice(0, 3).map((c, i) => (
              <span key={i} className={c.completed ? styles.clDone : undefined}>{c.text}</span>
            ))}
            {list.length > 3 && <span className={styles.clMore}>{t('moreChecklist', { n: list.length - 3 })}</span>}
          </span>
        )}
        {item.person && (
          <span className={styles.chip}>
            <Avatar name={item.person} initials={initialsOf(item.person)} small />
            {item.person}
          </span>
        )}
      </span>
    </>
  )

  if (item.kind === 'lesson') return <button type='button' className={cls} onClick={onOpen} aria-haspopup='dialog'>{body}</button>
  return item.href ? <Link href={item.href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>
}

function Avatar({ name, initials, url, bg, fg, small }: { name: string; initials: string; url?: string | null; bg?: string; fg?: string; small?: boolean }) {
  return (
    <span
      className={`${styles.avatar} ${small ? styles.avatarSmall : ''}`}
      style={url ? { backgroundImage: `url("${url}")` } : bg ? { background: bg, color: fg } : undefined}
      role={url ? 'img' : undefined}
      aria-label={url ? name : undefined}
      aria-hidden={url ? undefined : true}
    >
      {!url && initials}
    </span>
  )
}

function MiniCalendar({ today, selected, lessonDates, onPick, locale }: {
  today: string | null; selected: string | null; lessonDates: string[]; onPick: (key: string) => void; locale: string
}) {
  const t = useTranslations('today')
  const [offset, setOffset] = useState(0)
  if (!today) return <section className={styles.cal}><div className={`${styles.skel} ${styles.skelCal}`} /></section>

  const base = parseKey(today)
  const first = new Date(base.getFullYear(), base.getMonth() + offset, 1)
  const daysIn = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const lead = (first.getDay() + 6) % 7
  const has = new Set(lessonDates)
  const monday = new Date(2024, 0, 1) // понедельник
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(new Date(monday.getFullYear(), 0, 1 + i)))
  const month = new Intl.DateTimeFormat(locale, { month: 'long' }).format(first)

  return (
    <section className={styles.cal} aria-labelledby='today-cal'>
      <div className={styles.blockHead}>
        <h2 id='today-cal' className={styles.blockTitle}>{cap(month)} {first.getFullYear()}</h2>
        <span className={styles.dayNav}>
          <button type='button' className={styles.roundBtn} aria-label={t('prevMonth')} onClick={() => setOffset(o => o - 1)}><ChevronLeft size={15} /></button>
          <button type='button' className={styles.roundBtn} aria-label={t('nextMonth')} onClick={() => setOffset(o => o + 1)}><ChevronRight size={15} /></button>
        </span>
      </div>
      <div className={styles.calGrid}>
        {weekdays.map(w => <span key={w} className={styles.calWd}>{w}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: daysIn }, (_, i) => {
          const key = localDateKey(new Date(first.getFullYear(), first.getMonth(), i + 1))
          const lesson = has.has(key)
          return (
            <button
              type='button'
              key={key}
              onClick={() => onPick(key)}
              className={`${styles.calDay} ${key === today ? styles.calToday : ''} ${key === selected && key !== today ? styles.calSel : ''} ${key < today ? styles.calPast : ''}`}
              aria-current={key === today ? 'date' : undefined}
              aria-pressed={key === selected}
              aria-label={lesson ? `${i + 1}, ${t('hasLessons')}` : undefined}
            >
              {i + 1}
              {lesson && <span className={styles.calDot} aria-hidden />}
            </button>
          )
        })}
      </div>
    </section>
  )
}

// Скрытие рекламы на неделю: читаем localStorage как внешний источник — сервер всегда видит «скрыто», без мигания.
const noSubscribe = () => () => {}
const adHidden = () => {
  try {
    return Number(localStorage.getItem(AD_KEY)) > Date.now()
  } catch {
    return false
  }
}

function StorageAd({ role }: { role: TodayRole }) {
  const t = useTranslations('today')
  const hidden = useSyncExternalStore(noSubscribe, adHidden, () => true)
  const [closed, setClosed] = useState(false)
  if (hidden || closed) return null
  const teacher = role === 'teacher'

  const close = () => {
    setClosed(true)
    try { localStorage.setItem(AD_KEY, String(Date.now() + WEEK_MS)) } catch { /* без localStorage скрываем до перезагрузки */ }
  }

  return (
    <section className={styles.ad}>
      <button type='button' className={styles.adClose} onClick={close} aria-label={t('adClose')} title={t('adClose')}>
        <X size={15} />
      </button>
      <h2 className={styles.adTitle}>{t(teacher ? 'adTitleTeacher' : 'adTitleStudent')}</h2>
      <p className={styles.adText}>{t(teacher ? 'adTextTeacher' : 'adTextStudent')}</p>
      <div className={styles.adFoot}>
        <StorageArt />
        <Link href={teacher ? '/info-storage' : '/files'} className={styles.adGo} aria-label={t(teacher ? 'adOpenTeacher' : 'adOpenStudent')}>
          <ArrowRight size={20} strokeWidth={2.2} />
        </Link>
      </div>
    </section>
  )
}

/** Папка с листами и книжкой — штрих в цвет текста, заливка акцентом. */
function StorageArt() {
  return (
    <svg className={styles.art} viewBox='0 0 150 112' aria-hidden>
      <rect className={styles.artSheet} x='40' y='14' width='56' height='70' rx='6' transform='rotate(-8 68 49)' />
      <path className={styles.artLine} d='M50 30l30-4M51 40l34-5M52 50l22-3' transform='rotate(-8 68 49)' />
      <rect className={styles.artSheet} x='58' y='8' width='56' height='72' rx='6' transform='rotate(7 86 44)' />
      <path className={styles.artLine} d='M68 24h34M68 34h28M68 44h34M68 54h18' transform='rotate(7 86 44)' />
      <path className={styles.artFolderBack} d='M14 42a6 6 0 0 1 6-6h28l8 9h68a6 6 0 0 1 6 6v46a6 6 0 0 1-6 6H20a6 6 0 0 1-6-6z' />
      <path className={styles.artFolder} d='M10 56a6 6 0 0 1 6-6h112a6 6 0 0 1 6 6l-6 41a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6z' />
      <path className={styles.artLine} d='M58 72h28' />
      <circle className={styles.artSpark} cx='128' cy='22' r='3' />
      <path className={styles.artLine} d='M22 18v8M18 22h8' />
    </svg>
  )
}

function EmptyArt() {
  return (
    <svg className={styles.emptyArt} viewBox='0 0 120 96' aria-hidden>
      <rect className={styles.artSheet} x='26' y='10' width='68' height='80' rx='10' />
      <rect className={styles.artFolder} x='46' y='4' width='28' height='12' rx='4' />
      <path className={styles.artLine} d='M40 36l5 5 9-10M62 36h20M40 56l5 5 9-10M62 56h14M40 76h8M62 76h18' />
    </svg>
  )
}
