'use client'

// «Сегодня» × книги и файлы: пункт чтения с дневной целью, карточка серии (под часами, на телефоне — полоска сверху),
// чтение учеников у репетитора и окно сдачи файлов у ученика. Стили — общий модуль страницы.
import type { ReadingCover, ReadingStreak, TeacherReadingStudent } from '@/shared/lib/today/readingModel'
import { MAX_DAILY_PAGES, MIN_DAILY_PAGES, STREAK_GRACE_DAYS } from '@/shared/lib/today/readingModel'
import type { TodayItem, TodayPerson, TodayRole } from '@/shared/lib/today/todayModel'
import ModalWindowDefault from '@/shared/ui/Modals/ModalWindowDefault/ModalWindowDefault'
import { ArrowRight, BookOpen, Flame, FolderOpen, MessageCircle, Minus, Pause, Pencil, Plus, Upload } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import { useRef, useState } from 'react'
import styles from './TodayPage.module.scss'

export function Avatar({ name, initials, url, bg, fg, small }: { name: string; initials: string; url?: string | null; bg?: string; fg?: string; small?: boolean }) {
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

/** Мини-обложка как на полке /files: картинка или типографская обложка цветом корешка. */
export function MiniCover({ cover, title, size = 'sm' }: { cover?: ReadingCover; title: string; size?: 'sm' | 'xs' }) {
  return (
    <span
      className={`${styles.cover} ${size === 'xs' ? styles.coverXs : ''}`}
      style={{ ['--spine' as string]: cover?.spineColor ?? '#283048', ...(cover?.url ? { backgroundImage: `url("${cover.url}")` } : {}) }}
      aria-hidden
    >
      {!cover?.url && size === 'sm' && <b>{title}</b>}
    </span>
  )
}

const EXT_KIND: Record<string, string> = { pdf: 'pdf', doc: 'doc', docx: 'doc', odt: 'doc', jpg: 'img', jpeg: 'img', png: 'img', heic: 'img', webp: 'img' }

export function FileBadge({ name }: { name: string }) {
  const ext = name.includes('.') ? name.split('.').pop()!.toLowerCase() : ''
  return <span className={styles.fileBadge} data-kind={EXT_KIND[ext] ?? 'other'} aria-hidden>{(ext || '•').slice(0, 4).toUpperCase()}</span>
}

/** Полоса цели: до 20 страниц — по сегменту на страницу, дальше сплошная. */
function GoalBar({ done, total }: { done: number; total: number }) {
  if (total <= 20) {
    return (
      <span className={styles.goalSegs} aria-hidden>
        {Array.from({ length: total }, (_, i) => <i key={i} className={i < done ? styles.on : undefined} />)}
      </span>
    )
  }
  return <span className={styles.progressBar} aria-hidden><span style={{ transform: `scaleX(${Math.min(1, done / total)})` }} /></span>
}

const PRESETS = [5, 10, 15, 20, 30, 50]

function GoalPicker({ value, onSave, onCancel }: { value: number; onSave: (n: number) => void; onCancel: () => void }) {
  const t = useTranslations('today')
  const [draft, setDraft] = useState(value)
  const clamp = (n: number) => Math.min(MAX_DAILY_PAGES, Math.max(MIN_DAILY_PAGES, n))
  return (
    <span className={styles.goalPop} role='group' aria-label={t('goalTitle')}>
      <span className={styles.goalPopHead}>{t('goalTitle')}</span>
      <span className={styles.goalPresets}>
        {PRESETS.map(n => (
          <button key={n} type='button' className={n === draft ? styles.goalPresetOn : undefined} aria-pressed={n === draft} onClick={() => setDraft(n)}>{n}</button>
        ))}
      </span>
      <span className={styles.goalStepper}>
        <button type='button' aria-label={t('goalLess')} onClick={() => setDraft(d => clamp(d - 1))}><Minus size={15} /></button>
        <span><b>{draft}</b> {t('goalUnit')}</span>
        <button type='button' aria-label={t('goalMore')} onClick={() => setDraft(d => clamp(d + 1))}><Plus size={15} /></button>
      </span>
      <span className={styles.goalActions}>
        <button type='button' className={styles.ghostBtn} onClick={onCancel}>{t('goalCancel')}</button>
        <button type='button' className={`${styles.actBtn} ${styles.actBtnMain}`} onClick={() => onSave(draft)}>{t('goalSave')}</button>
      </span>
    </span>
  )
}

/** Книга в ленте: ученик — «Прочитать N стр.» со своей целью; репетитор — кто из учеников её выполнил. */
export function ReadingItem({ item, role, people, onGoal }: { item: TodayItem; role: TodayRole; people: TodayPerson[]; onGoal: (goal: number) => void }) {
  const t = useTranslations('today')
  const [editing, setEditing] = useState(false)
  const { done, total } = item.progress ?? { done: 0, total: 0 }
  const cls = `${styles.item} ${styles.readItem} ${item.done ? styles.itemDone : ''}`
  const go = item.href && (
    <Link href={item.href} className={styles.readGo} aria-label={t('openBook', { title: item.title })}>
      <ArrowRight size={18} strokeWidth={2.2} />
    </Link>
  )

  if (role === 'teacher') {
    const byId = new Map(people.map(p => [p.id, p]))
    return (
      <div className={cls}>
        <MiniCover cover={item.cover} title={item.title} />
        <span className={styles.itemMain}>
          <span className={styles.itemTop}>
            <span className={styles.itemTitle}>{t('readTeacherTitle', { title: item.title })}</span>
            <span className={styles.itemTime}>{t('readMet', { done, total })}</span>
          </span>
          <span className={styles.readers}>
            {(item.readers ?? []).slice(0, 4).map(r => {
              const p = byId.get(r.id)
              const met = r.pagesToday >= r.goal
              return (
                <span key={r.id} className={`${styles.chip} ${met ? styles.chipMet : ''}`}>
                  {p && <Avatar name={p.name} initials={p.initials} url={p.avatarUrl} bg={p.avatarColor} fg={p.avatarTextColor} small />}
                  {p?.name.split(' ')[0] ?? '—'} · {r.pagesToday}/{r.goal}
                </span>
              )
            })}
          </span>
        </span>
        {go}
      </div>
    )
  }

  return (
    <div className={cls}>
      <MiniCover cover={item.cover} title={item.title} />
      <span className={styles.itemMain}>
        <span className={styles.itemTop}>
          <span className={styles.itemTitle}>{t('readGoalTitle', { n: total })}</span>
          <span className={styles.itemTime}>{t('readPages', { done, total })}</span>
        </span>
        <span className={styles.itemMeta}>
          <span>«{item.title}»</span>
          {item.lastPage && <span>· {t('readFrom', { page: item.lastPage })}</span>}
          <button type='button' className={styles.goalBtn} onClick={() => setEditing(e => !e)} aria-expanded={editing}>
            {t('goalLabel', { n: total })}<Pencil size={12} aria-hidden />
          </button>
        </span>
        <GoalBar done={Math.min(done, total)} total={total} />
        {editing && <GoalPicker value={total} onSave={n => { onGoal(n); setEditing(false) }} onCancel={() => setEditing(false)} />}
      </span>
      {go}
    </div>
  )
}

const weekdays = (today: Date, locale: string) =>
  Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale, { weekday: 'short' })
    .format(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + i)))

/** Серия ученика: под часами, на телефоне — полоска первой строкой страницы. */
export function StreakCard({ streak, now }: { streak: ReadingStreak; now: Date }) {
  const t = useTranslations('today')
  const locale = useLocale()
  // пауза — уже пропущен целый день: запас тратится, считаем оставшиеся дни; пока не пропущен — без счётчика
  const paused = streak.days > 0 && !streak.readToday && streak.idleLeft < STREAK_GRACE_DAYS
  const last = paused && streak.idleLeft === 0
  const status = streak.readToday ? t('streakToday')
    : streak.days === 0 ? t('streakStart')
    : last ? t('streakLast')
    : paused ? t('streakPaused', { n: streak.idleLeft })
    : t('streakKeep')
  const wd = weekdays(now, locale)
  return (
    <section className={styles.streak} aria-label={t('streakEyebrow')}>
      <span className={styles.streakFlame} data-on={streak.days > 0} data-paused={paused} aria-hidden>
        <Flame size={20} strokeWidth={2.2} />
        {paused && <Pause size={9} strokeWidth={3} className={styles.streakPauseIcon} />}
      </span>
      <span className={styles.streakNum}><b>{streak.days}</b><span>{t('streakDays', { n: streak.days })}</span></span>
      <span className={styles.streakEyebrow}>{t('streakEyebrow')}</span>
      <span className={styles.streakWeek} role='img' aria-label={t('streakWeek', { n: streak.week.filter(Boolean).length })}>
        {streak.week.map((on, i) => (
          <span key={i}><small>{wd[i]}</small><i className={on ? styles.on : i === 6 ? styles.streakToday : undefined} /></span>
        ))}
      </span>
      <p className={`${styles.streakStatus} ${last ? styles.streakWarn : paused ? styles.streakPause : ''} ${streak.readToday ? styles.streakOk : ''}`}>
        <span className={styles.streakDot} />{status}
      </p>
    </section>
  )
}

/** Репетитор: кто из учеников читал сегодня. */
export function ReadersCard({ students, people, covers }: {
  students: TeacherReadingStudent[]; people: TodayPerson[]; covers: Map<string, { title: string; cover: ReadingCover }>
}) {
  const t = useTranslations('today')
  const byId = new Map(students.map(s => [s.id, s]))
  const readToday = students.filter(s => s.pagesToday > 0).length
  const rows = people
    .map(p => ({ p, r: byId.get(p.id) }))
    .filter(x => x.r)
    .sort((a, b) => b.r!.pagesToday - a.r!.pagesToday || b.r!.streak - a.r!.streak)
    .slice(0, 4)
  return (
    <section className={`${styles.streak} ${styles.streakTeacher}`} aria-label={t('readersEyebrow')}>
      <span className={styles.streakFlame} data-on={readToday > 0} aria-hidden><BookOpen size={19} strokeWidth={2.2} /></span>
      <span className={styles.streakNum}><b>{readToday}</b><span>{t('readersToday', { total: people.length })}</span></span>
      <span className={styles.streakEyebrow}>{t('readersEyebrow')}</span>
      <ul className={styles.readerList}>
        {rows.map(({ p, r }) => {
          const book = r!.bookId ? covers.get(r!.bookId) : undefined
          return (
            <li key={p.id} className={r!.pagesToday ? undefined : styles.readerIdle}>
              <Avatar name={p.name} initials={p.initials} url={p.avatarUrl} bg={p.avatarColor} fg={p.avatarTextColor} />
              <span className={styles.personText}>
                <span className={styles.personName}>{p.name}</span>
                <span className={styles.personSub}>
                  {r!.pagesToday ? t('readerPages', { n: r!.pagesToday }) : t('readerIdle')}
                  {r!.streak > 0 && ` · ${t('readerStreak', { n: r!.streak })}`}
                </span>
              </span>
              {book && <MiniCover cover={book.cover} title={book.title} size='xs' />}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export interface StudentDeadline {
  folderId: string; folderName: string; deadline: string; submitted: boolean; late?: boolean
  subfolderId?: string | null; teacherId?: string; files?: string[]
}

/** Ученик: сдача файлов к сроку — что уже сдано, догрузить, открыть папку, написать репетитору. */
export function DeadlineModal({ deadline, palette, fontClass, onClose, onUpload, onChat }: {
  deadline: StudentDeadline
  palette: string
  fontClass: string
  onClose: () => void
  onUpload: (folderId: string, files: File[]) => Promise<boolean>
  onChat: (teacherId: string) => void
}) {
  const t = useTranslations('today')
  const locale = useLocale()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const due = new Date(deadline.deadline)
  const files = deadline.files ?? []
  const status = deadline.late ? t('dlLate') : deadline.submitted ? t('dlDone') : due < new Date() ? t('overdue') : t('dlNone')
  const folder = deadline.subfolderId ?? deadline.folderId

  const pick = async (list: FileList | null) => {
    if (!list?.length || !deadline.subfolderId) return
    setBusy(true)
    await onUpload(deadline.subfolderId, [...list])
    setBusy(false)
    if (input.current) input.current.value = ''
  }

  return (
    <ModalWindowDefault isOpen onClose={onClose} additionalTitle={t('kind_deadline')}>
      <div className={`${styles.scope} ${styles.personModal} ${fontClass}`} data-palette={palette}>
        <div>
          <h2 className={styles.vipTitle}>{deadline.folderName}</h2>
          <p className={styles.dlDue}>
            {t('dlDue', { date: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(due) })}
            <span className={deadline.submitted ? styles.dlPillDone : styles.waitPill}>{status}</span>
          </p>
        </div>
        {files.length ? (
          <ul className={styles.dlFiles}>
            {files.map((f, i) => <li key={i}><FileBadge name={f} /><span>{f}</span></li>)}
          </ul>
        ) : (
          <p className={styles.personEmpty}>{t('dlNoFiles')}</p>
        )}
        {!deadline.subfolderId && <p className={styles.muted}>{t('dlNoSubfolder')}</p>}
        <input ref={input} type='file' multiple hidden onChange={e => void pick(e.target.files)} />
        <div className={styles.personActions}>
          <button type='button' className={`${styles.actBtn} ${styles.actBtnMain}`} disabled={busy || !deadline.subfolderId} onClick={() => input.current?.click()}>
            <Upload size={16} aria-hidden />{busy ? t('dlUploading') : t(files.length ? 'dlUploadMore' : 'dlUpload')}
          </button>
          <Link href={`/files?folder=${folder}`} className={styles.actBtn}><FolderOpen size={16} aria-hidden />{t('dlOpenFolder')}</Link>
          {deadline.teacherId && (
            <button type='button' className={styles.actBtn} onClick={() => onChat(deadline.teacherId!)}>
              <MessageCircle size={16} aria-hidden />{t('actChatTeacher')}
            </button>
          )}
        </div>
      </div>
    </ModalWindowDefault>
  )
}
