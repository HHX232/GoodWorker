'use client'

import { initialsOf, localDateKey, minutesUntil, type TodayDay, type TodayItem, type TodayPerson, type TodayRole } from '@/shared/lib/today/todayModel'
import { LessonPlanModal } from '@/widgets/Calendar/Modals/LessonPlanModal/LessonPlanModal'
import {
  ArrowRight, BookOpen, Check, ChevronLeft, ChevronRight, Clock3, FolderClock, GraduationCap, Plus, RotateCw, X,
} from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { Manrope } from 'next/font/google'
import Link from 'next/link'
import { useState, useSyncExternalStore } from 'react'
import styles from './TodayPage.module.scss'
import { useToday } from './useToday'
import { DevPaletteTab, usePalette } from './DevPaletteTab'

// глобальный reset ставит font-family: var(--font-main) каждому тегу — на странице подменяем переменную (см. .page)
const manrope = Manrope({ subsets: ['latin', 'cyrillic'], weight: ['400', '500', '600', '700', '800'], display: 'swap', variable: '--font-today' })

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

export function TodayPage({ role }: Props) {
  const t = useTranslations('today')
  const locale = useLocale()
  const [picked, setPicked] = useState<string | null>(null)
  const { day, now, loading, partialError, retry, toggleTask, savePlan } = useToday(role, picked ?? undefined)
  const [openPerson, setOpenPerson] = useState<TodayPerson | null>(null)
  const [noPlanId, setNoPlanId] = useState<string | null>(null)
  const palette = usePalette()

  const today = now ? localDateKey(now) : null
  const date = picked ?? today
  const isToday = date === today
  const calendarHref = role === 'teacher' ? '/calendar' : '/student-calendar'

  const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, o).format(d)
  const dateObj = date ? parseKey(date) : null

  const onPerson = (p: TodayPerson) => {
    if (p.plan) setOpenPerson(p)
    else setNoPlanId(id => (id === p.id ? null : p.id))
  }
  // свежий план после сохранения — из пересобранного дня
  const modalPlan = openPerson ? day?.people.find(p => p.id === openPerson.id)?.plan ?? openPerson.plan : null

  return (
    <div className={`${styles.page} ${manrope.variable}`} data-palette={palette}>
      <div className={styles.shell}>
        {/* ── левая колонка: люди + мини-календарь ── */}
        <aside className={styles.left}>
          <section className={styles.people} aria-labelledby='today-people'>
            <div className={styles.blockHead}>
              <h2 id='today-people' className={styles.blockTitle}>{t(role === 'teacher' ? 'peopleTeacher' : 'peopleStudent')}</h2>
              <Link href={calendarHref} className={styles.textLink}>{t('viewAll')}</Link>
            </div>
            {!day ? (
              <div className={styles.peopleList}>{[0, 1, 2].map(i => <div key={i} className={`${styles.skel} ${styles.skelPerson}`} />)}</div>
            ) : day.people.length === 0 ? (
              <p className={styles.muted}>{t(role === 'teacher' ? 'noPeopleTeacher' : 'noPeopleStudent')}</p>
            ) : (
              <ul className={styles.peopleList}>
                {day.people.map(p => (
                  <li key={p.id}>
                    <button
                      type='button'
                      className={`${styles.person} ${noPlanId === p.id ? styles.personOpen : ''}`}
                      onClick={() => onPerson(p)}
                      aria-expanded={p.plan ? undefined : noPlanId === p.id}
                      aria-haspopup={p.plan ? 'dialog' : undefined}
                    >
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
                    {noPlanId === p.id && (
                      <div className={styles.noPlan}>
                        <span>{t('noPlan')}</span>
                        {role === 'teacher' && <Link href='/calendar' className={styles.textLink}>{t('composePlan')}</Link>}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <MiniCalendar
            today={today}
            lessonDates={day?.lessonDates ?? []}
            href={calendarHref}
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
            <Link href={calendarHref} className={styles.plus} aria-label={t('addToCalendar')} title={t('addToCalendar')}>
              <Plus size={22} strokeWidth={2.2} />
            </Link>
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
              <Link href={calendarHref} className={styles.primaryBtn}>{t('openCalendar')}</Link>
            </div>
          ) : day ? (
            <ol className={styles.feed}>
              {day.items.map(item => (
                <li key={item.id} className={styles.row}>
                  <span className={styles.gutter} aria-hidden>
                    {item.done ? <Check size={16} strokeWidth={2.6} className={styles.tick} /> : <span className={styles.dash} />}
                  </span>
                  <ItemCard item={item} role={role} onToggle={() => toggleTask(item.sourceId)} />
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
        isOpen={!!modalPlan}
        onClose={() => setOpenPerson(null)}
        plan={modalPlan?.lessonPlan ?? null}
        readOnly={role === 'student'}
        onSave={role === 'teacher' && modalPlan ? plan => savePlan(modalPlan.eventId, plan) : undefined}
      />
      <DevPaletteTab value={palette} />
    </div>
  )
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

function ItemCard({ item, role, onToggle }: { item: TodayItem; role: TodayRole; onToggle: () => void }) {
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

function MiniCalendar({ today, lessonDates, href, locale }: { today: string | null; lessonDates: string[]; href: string; locale: string }) {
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
            <Link
              key={key}
              href={href}
              className={`${styles.calDay} ${key === today ? styles.calToday : ''} ${key < today ? styles.calPast : ''}`}
              aria-current={key === today ? 'date' : undefined}
              aria-label={lesson ? `${i + 1}, ${t('hasLessons')}` : undefined}
            >
              {i + 1}
              {lesson && <span className={styles.calDot} aria-hidden />}
            </Link>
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
