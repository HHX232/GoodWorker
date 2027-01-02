'use client'

import {useEffect, useState, type ReactNode} from 'react'
import {useQuery} from '@tanstack/react-query'
import {useTranslations} from 'next-intl'
import Link from 'next/link'
import {signOut} from 'next-auth/react'
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Download,
  FileText,
  FolderOpen,
  Home,
  Menu,
  MessagesSquare,
  PenLine,
  Send,
  Tag,
  NotebookPen,
  UserRound,
  UsersRound
} from 'lucide-react'
import {profileEmail} from '@/shared/lib/profileEmail'
import {GradeSelect, type GradeValue} from '@/shared/ui/inputs/GradeSelect/GradeSelect'
import {
  AboutSection,
  ExperienceSection,
  IdentitySection,
  PromoCodeSection,
  SubjectsEditModal,
  TeachingConfigSection,
  TelegramSection
} from '@/widgets/Dashboard/DashboardProfilePanel/DashboardProfilePanel'
import type {UsageResponse} from '@/shared/types/TutorFiles/tutorFiles.types'
import {StorageMeter} from '@/widgets/Files/StorageMeter/StorageMeter'
import {filesFetch} from '@/widgets/Files/lib'
import {VideoZone} from '@/widgets/Dashboard/VideoZone/VideoZone'
import {Offers} from './Offers'
import {Reports} from './Reports'
import {PersonalOffers} from './PersonalOffers'
import {Roster} from './Roster'
import {StudentAvatar} from './StudentAvatar'
import {Homework, Templates} from './Work'
import {Schedule, Streaks, useSchedule} from './Schedule'
import {useCopy} from './copy'
import s from './Workspace.module.scss'

export type Person = {
  id: string
  name: string
  avatarUrl?: string | null
  subject?: string
  schoolGrade?: number | null
  courseNumber?: number | null
}
export type Props = {
  teacher: boolean
  teacherId: string
  name: string
  avatarUrl: string | null
  email: string
  phone: string
  onName: (v: string) => void
  onPhone: (v: string) => void
  onPhoto: () => void
  onRemove: () => void
  onEmail: () => void
  onPassword: () => void
  onTranscripts: () => void
  onBookmarks: () => void
  save: () => Promise<void>
  reset: () => void
  saving: boolean
  dirty: boolean
  createOnLoad?: boolean
  requiresSubjects?: boolean
  personalCount?: number
  studentCount?: number
  callCount?: number
  totalHours?: number
  grade?: GradeValue | null
  onGrade?: (grade: GradeValue | null) => void
  teachers?: Person[]
  lessonTimes?: string[]
  materials: ReactNode
  isVip?: boolean
  vipExpiresAt?: string | null
}
type Tab = 'home' | 'roster' | 'offers' | 'resources' | 'profile' | 'homework' | 'teachers' | 'personal'
type Section = 'basic' | 'notifications' | 'security' | 'account'

function Settings({
  p,
  section,
  select,
  openTeaching
}: {
  p: Props
  section: Section
  select: (section: Section) => void
  openTeaching: () => void
}) {
  const c = useCopy(),
    t = useTranslations('dashboard')
  const labels = {
    basic: t('basicInfo'),
    notifications: c('notifications'),
    security: t('security'),
    account: c('account')
  }
  return (
    <div className={s.settings}>
      <div className={s.tabs}>
        {(Object.keys(labels) as Section[]).map((k) => (
          <button key={k} aria-pressed={section === k} onClick={() => select(k)}>
            {labels[k]}
          </button>
        ))}
      </div>
      {section === 'basic' && (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (p.dirty && !p.saving && p.name.trim()) void p.save()
            }}
          >
            <fieldset disabled={p.saving}>
              <div className={s.photo}>
                <button type='button' aria-label={c('photo')} onClick={p.onPhoto}>
                  <StudentAvatar name={p.name} avatarUrl={p.avatarUrl} size={86} />
                </button>
                <button className={s.action} type='button' onClick={p.onPhoto}>
                  <PenLine size={17} />
                  {c('photo')}
                </button>
                {p.avatarUrl && (
                  <button type='button' className={s.mutedButton} onClick={p.onRemove}>
                    {t('removePhoto')}
                  </button>
                )}
              </div>
              <div className={s.inputs}>
                <label>
                  {t('fullName')}
                  <input required value={p.name} autoComplete='name' onChange={(e) => p.onName(e.target.value)} />
                </label>
                <label>
                  {t('phone')}
                  <input
                    type='tel'
                    value={p.phone}
                    autoComplete='tel'
                    placeholder='+375 00 000-00-00'
                    onChange={(e) => p.onPhone(e.target.value)}
                  />
                </label>
              </div>
              {p.onGrade && (
                <GradeSelect
                  value={p.grade ?? null}
                  onChange={p.onGrade}
                  placeholder={t('schoolGradePlaceholder')}
                  schoolGroupLabel={t('schoolGroupLabel')}
                  universityGroupLabel={t('universityGroupLabel')}
                  schoolOptionLabel={(grade) => t('schoolGradeOption', {grade})}
                  universityOptionLabel={(course) => t('courseOption', {course})}
                />
              )}
              <div className={s.settingRow}>
                <div>
                  <b>{t('email')}</b>
                  <small>{profileEmail(p.email) ?? t('emailNotProvided')}</small>
                </div>
                <button className={s.action} type='button' onClick={p.onEmail}>
                  <PenLine size={16} />
                  {t('change')}
                </button>
              </div>
              {p.teacher && <p className={s.caption}>{c('private')}</p>}
              {p.dirty && (
                <div className={s.tools}>
                  <button className={s.primary} type='submit' disabled={!p.name.trim()}>
                    {p.saving ? t('saving') : c('save')}
                  </button>
                  <button type='button' className={s.secondary} onClick={p.reset}>
                    {c('cancel')}
                  </button>
                </div>
              )}
            </fieldset>
          </form>
          {p.teacher && (
            <div className={s.settingRow}>
              <b>{c('teach')}</b>
              <button className={s.action} onClick={openTeaching}>
                {c('offers')} <ChevronRight size={17} />
              </button>
            </div>
          )}
        </>
      )}
      {section === 'notifications' && (
        <>
          <TelegramSection showWelcome={false} onWelcomeClose={() => {}} />
          <Link href='/notifications' className={s.action}>
            {t('notificationsLink')} <ChevronRight size={16} />
          </Link>
        </>
      )}
      {section === 'security' && (
        <>
          <div className={s.settingRow}>
            {t('email')}
            <button className={s.action} onClick={p.onEmail}>
              {t('changeEmailTitle')}
            </button>
          </div>
          <div className={s.settingRow}>
            {t('password')}
            <button className={s.action} onClick={p.onPassword}>
              {t('changePasswordTitle')}
            </button>
          </div>
          {p.teacher && <IdentitySection />}
        </>
      )}
      {section === 'account' && (
        <>
          <div className={s.settingRow}>
            <Link className={s.action} href='/vip'>
              {p.isVip
                ? p.vipExpiresAt
                  ? t('vipUntil', {date: new Date(p.vipExpiresAt).toLocaleDateString()})
                  : t('vipInfinite')
                : t('getVip')}
            </Link>
            <button className={s.action} onClick={p.onBookmarks}>
              {t('bookmarks')}
            </button>
          </div>
          <PromoCodeSection />
          <div className={s.settingRow}>
            <Link className={s.action} href='/complaints'>
              {t('complaintsLink')}
            </Link>
            <button className={s.secondary} onClick={() => signOut({callbackUrl: '/login'})}>
              {t('logout')}
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function MaterialsStorage({teacher, id}: {teacher: boolean; id: string}) {
  const t = useTranslations('files')
  const c = useCopy()
  const {data, isPending, isError, refetch} = useQuery({
    queryKey: [teacher ? 'tutor-files' : 'student-files', 'usage', id],
    queryFn: () => filesFetch<UsageResponse>(teacher ? '/api/tutor-files/usage' : '/api/student-files/library?usage=1'),
    staleTime: 30000,
    retry: 1
  })
  return (
    <div className={s.storageLine}>
      <Link href={teacher ? '/files' : '/files?tab=mine'} className={s.storageLink}>
        <b>
          <FolderOpen size={22} />
          {teacher ? c('storage') : t('driveTitle')}
        </b>
        {data && <StorageMeter usage={data} />}
        {isPending && <progress aria-label={c('storage')} />}
        <ChevronRight size={20} />
      </Link>
      {isError && (
        <button className={s.action} onClick={() => void refetch()}>
          {c('retry')}
        </button>
      )}
    </div>
  )
}

export default function Workspace(p: Props) {
  const t = useTranslations('dashboard'),
    c = useCopy()
  const [tab, setTab] = useState<Tab>('home')
  const [section, select] = useState<Section>('basic')
  const [menu, setMenu] = useState(false)
  const [required, setRequired] = useState(p.teacher && p.requiresSubjects && !p.createOnLoad)
  const [teachersLimit, setLimit] = useState(12)
  const {teacher, teacherId: id} = p
  const schedule = useSchedule(p)
  const calendar = teacher ? '/calendar/' + id : '/student-calendar'
  const {data: unread} = useQuery({
    queryKey: ['profileB', 'unread', id],
    queryFn: async () => {
      const r = await fetch('/api/chat/unread-count')
      return r.ok ? ((await r.json()).count as number) : 0
    },
    refetchInterval: 60000
  })
  function go(next: Tab, group: Section = 'basic') {
    setTab(next)
    select(group)
    setMenu(false)
    window.scrollTo({top: 0})
    requestAnimationFrame(() => document.getElementById('profile-page-title')?.focus({preventScroll: true}))
  }
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = true
    }
    if (!p.dirty) return
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [p.dirty])
  const title = {
    home: teacher ? c('cabinet') : c('study'),
    teachers: c('teachers'),
    personal: c('personalOffers'),
    roster: c('students'),
    offers: c('offers'),
    resources: c('resources'),
    profile: c('profile'),
    homework: c('homework')
  }
  function nav(key: Tab, icon: ReactNode, extra?: ReactNode) {
    return (
      <button
        type='button'
        className={s.navItem}
        aria-current={tab === key ? 'page' : undefined}
        onClick={() => go(key)}
      >
        {icon}
        {key === 'home' ? c('home') : title[key]}
        {extra}
      </button>
    )
  }
  const chat = (
    <Link href='/chats' className={s.navItem}>
      <MessagesSquare />
      {c('chat')}
      {!!unread && <strong>{unread > 99 ? '99+' : unread}</strong>}
    </Link>
  )
  const stat = (
    <>
      <BarChart3 />
      <span>
        {t('statistics')}
        {!!p.callCount && (
          <small>
            {t('calls')} · {p.callCount}
            {p.totalHours ? ' · ' + t('hours') + ' ' + p.totalHours : ''}
          </small>
        )}
      </span>
    </>
  )
  const preview = teacher && (
    <Link href={'/users/' + id + '?profileVariant=B&preview=1'} className={s.action}>
      <UserRound size={17} />
      {c('preview')}
    </Link>
  )
  return (
    <div className={s.scope} data-profile-variant='B'>
      <div className={s.layout}>
        <aside className={s.side}>
          <div className={s.identity}>
            <button
              onClick={() => {
                go('profile')
                p.onPhoto()
              }}
              aria-label={c('photo')}
              disabled={p.saving}
            >
              <StudentAvatar name={p.name} avatarUrl={p.avatarUrl} size={52} />
            </button>
            <button className={s.name} onClick={() => go('profile')}>
              <b>{p.name || t('yourName')}</b>
              <small>{teacher ? c('tutor') : t('student')}</small>
            </button>
            <button className={s.edit} aria-label={t('edit')} onClick={() => go('profile')}>
              <PenLine size={17} />
            </button>
            <div className={s.mobile}>
              {chat}
              <button className={s.edit} aria-label={c('menu')} aria-expanded={menu} onClick={() => setMenu(!menu)}>
                <Menu size={21} />
              </button>
            </div>
          </div>
          <nav className={s.nav} data-open={menu}>
            {nav('home', <Home />)}
            <div className={s.desktop}>{chat}</div>
            {teacher
              ? nav('roster', <UsersRound />, p.studentCount ? <small>{p.studentCount}</small> : null)
              : nav('teachers', <UsersRound />)}
            {teacher ? nav('offers', <Tag />) : nav('homework', <BookOpen />)}
            {!teacher && nav('personal', <Tag />, p.personalCount ? <strong>{p.personalCount}</strong> : null)}
            {nav('resources', <FileText />)}
            {!teacher && (
              <Link href='/info-lecture' className={s.navItem}>
                <NotebookPen />
                {c('lecture')}
              </Link>
            )}
            <Link href='/files' className={s.navItem}>
              <FolderOpen />
              {c('storage')}
            </Link>
            <Link href={calendar} className={s.navItem}>
              <CalendarDays />
              {t('calendar')}
            </Link>
            {teacher ? (
              <Link className={s.navItem} href={'/statistics/' + id}>
                {stat}
              </Link>
            ) : (
              <Link className={s.navItem} href='/student-statistics' target='_blank' rel='noopener noreferrer'>
                {stat}
              </Link>
            )}
            {nav('profile', <UserRound />, p.dirty ? <strong>•</strong> : null)}
            <button type='button' className={s.navItem} onClick={() => go('profile', 'notifications')}>
              <Send /> Telegram
            </button>
            {process.env.NODE_ENV === 'development' && (
              <button disabled className={s.navItem}>
                <Download />
                {c('app')}
              </button>
            )}
          </nav>
          {teacher && schedule.next && <Schedule compact p={p} model={schedule} />}
        </aside>
        <div className={s.content}>
          <div className={s.heading}>
            <h1 tabIndex={-1} id='profile-page-title'>
              {title[tab]}
            </h1>
            {!teacher && tab === 'home' && <Streaks p={p} model={schedule} />}
            {tab === 'home' && teacher && <div className={s.tools}>{preview}</div>}
          </div>
          {tab === 'home' && (
            <>
              {teacher && (
                <>
                  <Offers
                    overview
                    teacherId={id}
                    name={p.name}
                    createOnLoad={p.createOnLoad}
                    onAll={() => go('offers')}
                  />
                  <VideoZone compact ownerName={p.name} />
                </>
              )}
              <Schedule p={p} model={schedule} onPersonal={() => go('personal')} />
              {!teacher && <VideoZone compact isStudent ownerName={p.name} />}
              <div className={s.settingRow}>
                {teacher && <Reports teacherId={id} />}
                <Link className={s.action} href='/today'>
                  {t('today')} <ChevronRight size={16} />
                </Link>
                <button className={s.action} onClick={p.onTranscripts}>
                  <FileText size={17} />
                  {t('callTranscripts')}
                </button>
              </div>
            </>
          )}
          {teacher && tab === 'offers' && (
            <Offers teacherId={id} name={p.name} onAll={() => go('offers')}>
              <div className={s.teaching}>
                <div>
                  <h2>{c('teach')}</h2>
                  <TeachingConfigSection />
                </div>
                <AboutSection />
                <details>
                  <summary>{t('expSection')}</summary>
                  <ExperienceSection />
                </details>
              </div>
            </Offers>
          )}
          {tab === 'roster' && teacher && <Roster teacherId={id} />}
          {tab === 'homework' && !teacher && <Homework lessons={schedule.events} />}
          {tab === 'personal' && !teacher && <PersonalOffers />}
          {tab === 'teachers' && !teacher && (
            <>
              {p.teachers?.slice(0, teachersLimit).map((person) => (
                <Link className={s.settingRow} key={person.id} href={'/users/' + person.id + '?profileVariant=B'}>
                  <StudentAvatar {...person} />
                  <div>
                    <b>{person.name}</b>
                    <small>{person.subject}</small>
                  </div>
                  <span className={s.action}>
                    {c('teacherPage')}
                    <ChevronRight size={18} />
                  </span>
                </Link>
              ))}
              <div className={s.tools}>
                {(p.teachers?.length || 0) > teachersLimit && (
                  <button className={s.secondary} onClick={() => setLimit((n) => n + 12)}>
                    {c('more')}
                  </button>
                )}
                <Link className={s.primary} href='/teachers'>
                  {c('find')}
                </Link>
              </div>
            </>
          )}
          {tab === 'resources' && (
            <>
              <MaterialsStorage teacher={teacher} id={id} />
              <div className={s.resourceLinks}>
                <button className={s.action} onClick={p.onTranscripts}>
                  <FileText size={18} />
                  {t('callTranscripts')}
                </button>
                <Link href='/lecture' className={s.action}>
                  <FileText size={18} />
                  {t('callNotes')}
                </Link>
              </div>
              {teacher && <Templates />}
              {p.materials}
            </>
          )}
          {tab === 'profile' && <Settings p={p} section={section} select={select} openTeaching={() => go('offers')} />}
        </div>
      </div>
      {required && <SubjectsEditModal initial={[]} required onClose={() => setRequired(false)} />}
    </div>
  )
}
