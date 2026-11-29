'use client'

import { calendarPeriodProgress, initialsOf, localDateKey, minutesUntil, type TodayDay, type TodayItem, type TodayRole } from '@/shared/lib/today/todayModel'
import { LessonPlanModal, type LessonPlanAction } from '@/widgets/Calendar/Modals/LessonPlanModal/LessonPlanModal'
import { CalendarTaskCreateModal } from '@/widgets/Calendar/Modals/CalendarTaskCreateModal/CalendarTaskCreateModal'
import { CalendarCreateModal } from '@/widgets/Calendar/Modals/CalendarCreateModal/CalendarCreateModal'
import ModalWindowDefault from '@/shared/ui/Modals/ModalWindowDefault/ModalWindowDefault'
import { SubmissionStatusModal, type SubmissionStatus } from '@/widgets/Calendar/Modals/SubmissionStatusModal/SubmissionStatusModal'
import { Avatar, DeadlineModal, FileBadge, ReadersCard, ReadingItem, StreakCard, type StudentDeadline } from './TodayReading'
import type { StudentRaw, TeacherRaw } from '@/shared/lib/today/todayModel'
import {
  ArrowRight, BookOpen, CalendarDays, CalendarPlus, Check, ChevronLeft, ChevronRight, Clock3, Crown, FolderClock, GraduationCap, Hourglass,
  MessageCircle, Plus, RotateCw, X,
} from 'lucide-react'
import { toast } from 'sonner'
import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useSyncExternalStore } from 'react'
import styles from './TodayPage.module.scss'
import { useToday } from './useToday'
import { DevPaletteTab } from './DevPaletteTab'
import { usePalette } from '@/shared/lib/today/todayPalette'
import { todayFont } from '@/shared/lib/today/todayFont'
import type { CalendarEvent, CalendarTask, LessonPlan } from '@/shared/types/Calendar/calendar.types'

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
  teacherId?: string
  /** VIP репетитора (ИИ-план урока); у ученика не нужен */
  isVip?: boolean
}

/** Форма занятия из календаря: новое занятие с учеником или правка урока (выбрать предмет для ИИ-плана). */
type EventForm = { studentId?: string; editing?: CalendarEvent }

export function TodayPage({ role, isVip = false, teacherId }: Props) {
  const t = useTranslations('today')
  const tPlan = useTranslations('calendar.lessonPlan')
  const locale = useLocale()
  const [picked, setPicked] = useState<string | null>(null)
  const { day, raw, now, loading, partialError, retry, toggleTask, savePlan, addTask, saveEvents, generatePlan, setGoal, uploadToFolder } = useToday(role, picked ?? undefined)
  const periodItems = day?.items.filter(item => item.period && item.kind === 'task') ?? []
  const periodEvents = day?.items.filter(item => item.period && item.kind === 'lesson') ?? []
  const reviewItems = role === 'teacher' ? day?.items.filter(item => item.kind === 'homework') ?? [] : []
  const dailyItems = day?.items.filter(item => !item.period && !(role === 'teacher' && item.kind === 'homework')) ?? []
  const scheduledCount = dailyItems.length + periodItems.length + periodEvents.length
  const scheduledDone = dailyItems.filter(item => item.done).length + periodItems.filter(item => item.done).length + periodEvents.filter(item => item.done).length
  const [periodDialog, setPeriodDialog] = useState<{id: string; mode: 'details' | 'confirm'} | null>(null)
  const [openItem, setOpenItem] = useState<string | null>(null)
  const [personId, setPersonId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [eventForm, setEventForm] = useState<EventForm | null>(null)
  const [vipOpen, setVipOpen] = useState(false)
  const [deadlineId, setDeadlineId] = useState<string | null>(null)
  const palette = usePalette()
  const router = useRouter()

  const today = now ? localDateKey(now) : null
  const date = picked ?? today
  const isToday = date === today
  const calendarHref = role === 'teacher' ? '/calendar' : '/student-calendar'

  const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, o).format(d)
  const dateObj = date ? parseKey(date) : null

  // урок модалки — из пересобранного дня, поэтому план после сохранения свежий
  const lesson = lessonOf(openItem, day)
  const person = personId ? day?.people.find(p => p.id === personId) ?? null : null
  const openFor = (item: TodayItem) => (item.kind === 'deadline' ? setDeadlineId(item.sourceId) : setOpenItem(item.id))
  const teacherRaw = role === 'teacher' ? raw as TeacherRaw | null : null
  const periodTask = periodItems.find(item => item.id === periodDialog?.id)
  const taskDetails = teacherRaw?.calendar?.tasks.find(task => task.id === periodTask?.sourceId)
  const studentRaw = role === 'student' ? raw as StudentRaw | null : null
  const reading = teacherRaw?.reading ?? studentRaw?.reading ?? null
  const readingCard = !now || !day || !reading ? null
    : reading.role === 'student'
      ? (reading.streak.days > 0 || reading.books.length > 0) && <StreakCard streak={reading.streak} now={now} />
      : reading.students.length > 0 && (
        <ReadersCard students={reading.students} people={day.people} covers={new Map(reading.books.map(b => [b.id, b]))} />
      )
  const teacherCal = role === 'teacher' ? (raw as { calendar?: { events: CalendarEvent[]; categoryIds?: string[] } | null } | null)?.calendar : null

  const createPlan = async (eventId: string, notes: string) => {
    if (!isVip) return setVipOpen(true)
    const res = await generatePlan(eventId, notes)
    if (res === 'vip') setVipOpen(true)
    else if (res === 'error') toast.error(tPlan('generateError'))
    else if (res === 'needsSubject') {
      // у урока нет ученика/предмета — та же форма урока, что в календаре, там выбрать и сгенерировать
      toast.error(tPlan('subjectRequired'))
      const editing = teacherCal?.events.find(e => e.id === eventId)
      if (editing) { setOpenItem(null); setEventForm({ editing }) }
    }
  }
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
                    <button type='button' className={styles.person} onClick={() => setPersonId(p.id)} aria-haspopup='dialog'>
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
            lessonPeriods={day?.lessonPeriods ?? []}
            onPick={key => setPicked(key === today ? null : key)}
            locale={locale}
            href={calendarHref}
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

          {scheduledCount > 0 && (
            <div className={styles.progress}>
              <span className={styles.progressText}>{t('progress', { done: scheduledDone, total: scheduledCount })}</span>
              <span className={styles.progressBar} aria-hidden>
                <span style={{ transform: `scaleX(${scheduledDone / scheduledCount})` }} />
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
          ) : day && scheduledCount === 0 && reviewItems.length === 0 ? (
            <div className={styles.empty}>
              <EmptyArt />
              <p className={styles.emptyTitle}>{t(isToday ? 'emptyToday' : 'emptyDay')}</p>
              <p className={styles.muted}>{t('emptyHint')}</p>
              {role === 'teacher'
                ? <button type='button' className={styles.primaryBtn} onClick={() => setCreating(true)}>{t('addTask')}</button>
                : <Link href={calendarHref} className={styles.primaryBtn}>{t('openCalendar')}</Link>}
            </div>
          ) : day && dailyItems.length > 0 ? (
            <ol className={styles.feed}>
              {dailyItems.map(item => (
                <li key={item.id} className={styles.row}>
                  <Gutter item={item} role={role} />
                  {item.kind === 'reading'
                    ? <ReadingItem item={item} role={role} people={day.people} onGoal={g => void setGoal(item.sourceId, g)} />
                    : <ItemCard item={item} role={role} onToggle={() => toggleTask(item.sourceId)} onOpen={() => openFor(item)} />}
                </li>
              ))}
            </ol>
          ) : null}

          {periodEvents.length > 0 && (
            <section className={styles.periodSection} aria-labelledby='today-period-events'>
              <h2 id='today-period-events'>{t('periodEvents')}</h2>
              {periodEvents.map(item => (
                <ItemCard key={item.id} item={item} role={role} progressDate={today ?? day?.date}
                  onToggle={() => {}} onOpen={() => openFor(item)} />
              ))}
            </section>
          )}

          {periodItems.length > 0 && (
            <section className={styles.periodSection} aria-labelledby='today-period-tasks'>
              <h2 id='today-period-tasks'>{t('periodTasks')}</h2>
              {periodItems.map(item => (
                <ItemCard key={item.id} item={item} role={role} progressDate={today ?? day?.date}
                  onToggle={() => item.done
                    ? void toggleTask(item.sourceId)
                    : setPeriodDialog({id: item.id, mode: 'confirm'})}
                  onOpen={() => setPeriodDialog({id: item.id, mode: 'details'})} />
              ))}
            </section>
          )}

          {reviewItems.length > 0 && (
            <section className={styles.periodSection} aria-labelledby='today-homework-review'>
              <h2 id='today-homework-review'>{t('homeworkReview')}</h2>
              {reviewItems.map(item => (
                <ItemCard key={item.id} item={item} role={role} onToggle={() => {}} onOpen={() => openFor(item)} />
              ))}
            </section>
          )}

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
          {readingCard}
          <StorageAd role={role} />
          {role === 'teacher' && teacherId && (
            <Link href={`/statistics/${teacherId}`} className={`${styles.calLink} ${styles.statsLink}`}>
              <span>{t('myStatistics')}</span><ArrowRight size={16} className={styles.calLinkArrow} aria-hidden />
            </Link>
          )}
        </aside>
      </div>

      {periodTask?.period && periodDialog && (
        <PeriodTaskDialog item={periodTask} task={taskDetails} mode={periodDialog.mode} palette={palette}
          progressDate={today ?? day?.date ?? periodTask.period.start}
          onClose={() => setPeriodDialog(null)}
          onConfirm={() => {
            setPeriodDialog(null)
            if (!periodTask.done) void toggleTask(periodTask.sourceId)
          }} />
      )}
      <LessonPlanModal
        isOpen={!!lesson}
        onClose={() => setOpenItem(null)}
        plan={lesson?.plan ?? null}
        readOnly={role === 'student'}
        onSave={role === 'teacher' && lesson?.eventId ? plan => savePlan(lesson.eventId!, plan) : undefined}
        eyebrow={eyebrow || undefined}
        actions={lessonActions}
        emptyText={lesson ? t('noPlan') : undefined}
        onCreate={role === 'teacher' && lesson?.eventId ? notes => createPlan(lesson.eventId!, notes) : undefined}
        createLocked={!isVip}
      />
      {person && day && (
        <PersonDayModal
          person={person}
          items={day.items.filter(i => i.personId === person.id || (!i.personId && !!i.person && i.person === person.name))}
          role={role}
          palette={palette}
          dateLabel={dateObj ? cap(fmt(dateObj, { weekday: 'long', day: 'numeric', month: 'long' })) : ''}
          onClose={() => setPersonId(null)}
          onOpenItem={item => { setPersonId(null); openFor(item) }}
          onToggle={toggleTask}
          onChat={() => void openChat(person.id)}
          onSchedule={() => { setPersonId(null); setEventForm({ studentId: person.id }) }}
        />
      )}
      {role === 'teacher' && (
        <SubmissionStatusModal
          status={(deadlineId && teacherRaw?.deadlines?.find(d => d.folderId === deadlineId) as SubmissionStatus | undefined) || null}
          onClose={() => setDeadlineId(null)}
        />
      )}
      {(() => {
        const d = deadlineId ? studentRaw?.deadlines?.find(x => x.folderId === deadlineId) : undefined
        return d && (
          <DeadlineModal
            deadline={d as StudentDeadline}
            palette={palette}
            fontClass={todayFont.variable}
            onClose={() => setDeadlineId(null)}
            onUpload={uploadToFolder}
            onChat={id => void openChat(id)}
          />
        )
      })()}
      <ModalWindowDefault isOpen={vipOpen} onClose={() => setVipOpen(false)} additionalTitle={t('vipEyebrow')}>
        <div className={`${styles.scope} ${styles.vip} ${todayFont.variable}`} data-palette={palette}>
          <span className={styles.vipIcon}><Crown size={26} strokeWidth={1.8} aria-hidden /></span>
          <h2 className={styles.vipTitle}>{t('vipTitle')}</h2>
          <p className={styles.vipText}>{t('vipText')}</p>
          <div className={styles.vipActions}>
            <Link href='/vip' className={styles.primaryBtn}>{t('vipCta')}</Link>
            <button type='button' className={styles.ghostBtn} onClick={() => setVipOpen(false)}>{t('vipLater')}</button>
          </div>
        </div>
      </ModalWindowDefault>
      {role === 'teacher' && (
        <CalendarCreateModal
          isOpen={!!eventForm}
          onClose={() => setEventForm(null)}
          initialDate={date}
          initialStudentId={eventForm?.studentId ?? null}
          editingEvent={eventForm?.editing ?? null}
          teacherStudents={((raw as { students?: { id: string; name: string }[] | null } | null)?.students ?? []).map(s => ({ id: s.id, name: s.name }))}
          teacherCategoryIds={teacherCal?.categoryIds}
          isVip={isVip}
          onSave={async ev => { if (await saveEvents([ev])) setEventForm(null) }}
          onSaveMany={async list => { if (await saveEvents(list)) setEventForm(null) }}
        />
      )}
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

function lessonOf(id: string | null, day: TodayDay | null): OpenLesson | null {
  const i = id ? day?.items.find(x => x.id === id && x.kind === 'lesson') : undefined
  if (!i || !day) return null
  return { eventId: i.sourceId, plan: i.lessonPlan ?? null, personId: i.personId, person: i.person, date: day.date, start: i.start, end: i.end }
}

/** ДЗ, сданное и ждущее проверки репетитора: в ленте не «сделано», но и не «не сдано». */
const awaitsReview = (item: TodayItem, role: TodayRole) => role === 'teacher' && item.kind === 'homework' && !item.done

function Gutter({ item, role }: { item: TodayItem; role: TodayRole }) {
  return (
    <span className={styles.gutter} aria-hidden>
      {item.done ? <Check size={16} strokeWidth={2.6} className={styles.tick} />
        : awaitsReview(item, role) ? <Hourglass size={15} strokeWidth={2.2} className={styles.wait} />
        : <span className={styles.dash} />}
    </span>
  )
}

/** Человек слева: его дела на выбранный день + быстрые действия. */
function PersonDayModal({ person, items, role, palette, dateLabel, onClose, onOpenItem, onToggle, onChat, onSchedule }: {
  person: TodayDay['people'][number]
  items: TodayItem[]
  role: TodayRole
  palette: string
  dateLabel: string
  onClose: () => void
  onOpenItem: (item: TodayItem) => void
  onToggle: (taskId: string) => void
  onChat: () => void
  onSchedule: () => void
}) {
  const t = useTranslations('today')
  const teacher = role === 'teacher'
  return (
    <ModalWindowDefault isOpen onClose={onClose} additionalTitle={dateLabel}>
      <div className={`${styles.scope} ${styles.personModal} ${todayFont.variable}`} data-palette={palette}>
        <div className={styles.personHead}>
          <Avatar name={person.name} initials={person.initials} url={person.avatarUrl} bg={person.avatarColor} fg={person.avatarTextColor} />
          <div className={styles.personText}>
            <span className={styles.personHeadName}>{person.name}</span>
            <span className={styles.personSub}>{t('personCount', { n: items.length })}</span>
          </div>
        </div>
        {items.length === 0 ? (
          <p className={styles.personEmpty}>{t('personEmpty', { name: person.name })}</p>
        ) : (
          <ol className={styles.feed}>
            {items.map(item => (
              <li key={item.id} className={styles.row}>
                <Gutter item={item} role={role} />
                <ItemCard item={item} role={role} onToggle={() => onToggle(item.sourceId)} onOpen={() => onOpenItem(item)} hidePerson />
              </li>
            ))}
          </ol>
        )}
        <div className={styles.personActions}>
          {teacher ? (
            <>
              <Link href={`/homework/create?studentId=${person.id}`} className={styles.actBtn}><BookOpen size={16} aria-hidden />{t('actHomework')}</Link>
              <button type='button' className={styles.actBtn} onClick={onSchedule}><CalendarPlus size={16} aria-hidden />{t('actSchedule')}</button>
            </>
          ) : (
            <Link href='/homework' className={styles.actBtn}><BookOpen size={16} aria-hidden />{t('actMyHomework')}</Link>
          )}
          <button type='button' className={`${styles.actBtn} ${styles.actBtnMain}`} onClick={onChat}>
            <MessageCircle size={16} aria-hidden />{t(teacher ? 'actChatStudent' : 'actChatTeacher')}
          </button>
        </div>
      </div>
    </ModalWindowDefault>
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

function formatTaskPeriod(period: NonNullable<TodayItem['period']>, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric', month: 'short',
    ...(period.start.slice(0, 4) !== period.end.slice(0, 4) ? {year: 'numeric'} : {}),
  }).formatRange(parseKey(period.start), parseKey(period.end))
}

function PeriodProgress({period, date}: {period: NonNullable<TodayItem['period']>; date: string}) {
  const t = useTranslations('today')
  const {elapsed, total} = calendarPeriodProgress(period, date)
  const label = t('periodElapsed', {elapsed, total})
  const fill = (100 * elapsed) / total
  const labelInside = fill >= 25

  return (
    <span className={styles.periodProgress}>
      <span className={styles.periodTrack} style={{backgroundSize: `${100 / total}% 100%`}} aria-hidden='true'>
        <span className={styles.periodFill} style={{width: `${fill}%`}}>
          {labelInside && <span>{elapsed}/{total}</span>}
        </span>
      </span>
      <span className={labelInside ? styles.periodScreenReader : styles.periodProgressLabel}>{label}</span>
    </span>
  )
}

function PeriodTaskDialog({item, task, mode, palette, progressDate, onClose, onConfirm}: {
  item: TodayItem
  task?: CalendarTask
  mode: 'details' | 'confirm'
  palette: ReturnType<typeof usePalette>
  progressDate: string
  onClose: () => void
  onConfirm: () => void
}) {
  const t = useTranslations('today')
  const tTask = useTranslations('calendar.taskModal')
  const locale = useLocale()
  const period = item.period!
  const {total} = calendarPeriodProgress(period, progressDate)

  return (
    <ModalWindowDefault isOpen onClose={onClose} additionalTitle={item.title}>
      <div className={`${styles.scope} ${styles.periodDialog} ${todayFont.variable}`} data-palette={palette}>
        {mode === 'confirm' ? (
          <>
            <h2>{t('periodConfirm', {total})}</h2>
            <div className={styles.vipActions}>
              <button type='button' className={styles.ghostBtn} onClick={onClose}>{t('periodCancel')}</button>
              <button type='button' className={styles.primaryBtn} onClick={onConfirm}>{t('periodComplete')}</button>
            </div>
          </>
        ) : (
          <>
            <span className={styles.periodPill}>{formatTaskPeriod(period, locale)}</span>
            <PeriodProgress period={period} date={progressDate} />
            <dl className={styles.periodMeta}>
              <div><dt>{tTask('statusLabel')}</dt><dd>{tTask(item.done ? 'statusDone' : 'statusInProgress')}</dd></div>
              {task?.startTime && task.endTime && <div><dt>{t('periodHours')}</dt><dd>{task.startTime}–{task.endTime}</dd></div>}
              {task?.category && <div><dt>{tTask('categoryLabel')}</dt><dd>{task.category}</dd></div>}
              {task?.priority && <div><dt>{tTask('priorityLabel')}</dt><dd>{tTask(task.priority === 'high' ? 'priorityHigh' : task.priority === 'medium' ? 'priorityMedium' : 'priorityLow')}</dd></div>}
            </dl>
            {item.description && <p>{item.description}</p>}
            {!!item.checklist?.length && <ul className={styles.periodChecklist}>{item.checklist.map((entry, index) => (
              <li key={index} className={entry.completed ? styles.clDone : undefined}>{entry.text}</li>
            ))}</ul>}
          </>
        )}
      </div>
    </ModalWindowDefault>
  )
}

const KIND_ICON = { lesson: GraduationCap, homework: BookOpen, deadline: FolderClock, reading: BookOpen } as const

function ItemCard({ item, role, onToggle, onOpen, hidePerson, progressDate }: { item: TodayItem; role: TodayRole; onToggle: () => void; onOpen: () => void; hidePerson?: boolean; progressDate?: string }) {
  const t = useTranslations('today')
  const locale = useLocale()
  const cls = `${styles.item} ${item.done ? styles.itemDone : ''} ${item.overdue ? styles.itemOverdue : ''} ${item.period ? styles.periodCard : ''}`

  const status =
    item.kind === 'homework' ? (role === 'teacher' ? (item.done ? t('hwReviewed') : null) : item.done ? t('hwSubmitted') : null)
    : item.kind === 'deadline' ? (role === 'teacher' ? (item.done ? t('deadlineAllIn') : null) : item.done ? t('hwSubmitted') : null)
    : null
  const time = item.kind === 'lesson'
    ? item.start && (item.end ? `${item.start} — ${item.end}` : item.start)
    : item.start && t('dueAt', { time: item.start })
  const list = item.checklist ?? []
  const period = item.period && formatTaskPeriod(item.period, locale)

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
          {period && item.kind === 'task'
            ? <button type='button' className={`${styles.itemTitle} ${styles.periodTitle}`} onClick={onOpen} aria-haspopup='dialog'>{item.title}</button>
            : <span className={styles.itemTitle}>{item.title}</span>}
          {time && <span className={styles.itemTime}>{time}</span>}
        </span>
        <span className={styles.itemMeta}>
          <span className={period ? styles.periodPill : undefined}>{period || t(`kind_${item.kind}`)}</span>
          {status && <span>· {status}</span>}
          {item.overdue && <span className={styles.badge}>{t('overdue')}</span>}
          {awaitsReview(item, role) && <span className={styles.waitPill}><span className={styles.waitDot} />{t('hwToReview')}</span>}
          {item.kind === 'deadline' && role === 'teacher' && item.progress && !item.done && (
            <span className={styles.waitPill}>{t('dlSubmitted', item.progress)}</span>
          )}
        </span>
        {item.period && progressDate && <PeriodProgress period={item.period} date={progressDate} />}
        {!!item.files?.length && (
          <span className={styles.fileRow}>
            {item.files.slice(-3).map((f, i) => <FileBadge key={i} name={f} />)}
            <span>{t('dlFilesCount', { n: item.files.length })}</span>
          </span>
        )}
        {item.description && <span className={styles.itemDesc}>{item.description}</span>}
        {list.length > 0 && (
          <span className={styles.checklist}>
            {list.slice(0, 3).map((c, i) => (
              <span key={i} className={c.completed ? styles.clDone : undefined}>{c.text}</span>
            ))}
            {list.length > 3 && <span className={styles.clMore}>{t('moreChecklist', { n: list.length - 3 })}</span>}
          </span>
        )}
        {item.person && !hidePerson && (
          <span className={styles.chip}>
            <Avatar name={item.person} initials={initialsOf(item.person)} small />
            {item.person}
          </span>
        )}
      </span>
    </>
  )

  if (item.kind === 'lesson' || item.kind === 'deadline') return <button type='button' className={cls} onClick={onOpen} aria-haspopup='dialog'>{body}</button>
  return item.href ? <Link href={item.href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>
}


function MiniCalendar({ today, selected, lessonDates, lessonPeriods, onPick, locale, href }: {
  today: string | null; selected: string | null; lessonDates: string[]; lessonPeriods: TodayDay['lessonPeriods']; onPick: (key: string) => void; locale: string; href: string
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
          const lesson = has.has(key) || lessonPeriods.some(period => period.start <= key && key <= period.end)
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
      <Link href={href} className={styles.calLink}>
        <CalendarDays size={16} aria-hidden />
        {t('toCalendar')}
        <ArrowRight size={16} aria-hidden className={styles.calLinkArrow} />
      </Link>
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
