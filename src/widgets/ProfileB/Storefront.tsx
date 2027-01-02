'use client'

import {useLocale, useTranslations} from 'next-intl'
import {useEffect, useRef, useState, type ReactNode} from 'react'
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  ChevronRight,
  GraduationCap,
  Languages,
  Menu,
  MessageCircle,
  Star,
  Tag,
  UserRound,
  Video,
  X
} from 'lucide-react'
import {toast} from 'sonner'
import Link from 'next/link'
import {authLink} from '@/shared/lib/authReturn'
import {TEACHER_LANGUAGES} from '@/shared/ui/inputs/LanguageSelect/LanguageSelect'
import {VerifiedBadge} from '@/shared/ui/VerifiedBadge/VerifiedBadge'
import {BookServiceModal} from '@/widgets/Dashboard/BookServiceModal/BookServiceModal'
import {DashboardCenter} from '@/widgets/Dashboard/DashboardCenter/DashboardCenter'
import {PublicReviewsSidebar} from '@/widgets/Dashboard/PublicReviewsSidebar/PublicReviewsSidebar'
import {useOffers} from './Offers'
import {OfferCard, type Service} from './OfferCard'
import {offerCopy} from './offerCopy'
import {StudentAvatar} from './StudentAvatar'
import {useCopy} from './copy'
import view from './Storefront.module.scss'
import s from './Offers.module.scss'
import st from './Workspace.module.scss'

export type Audience = {
  viewerId: string
  student: boolean
  rating: number | null
  reviews: number
  experience?: string
  pending: string[]
  languages: string[]
}

type Props = {
  teacherId: string
  name: string
  avatarUrl: string | null
  bio?: string | null
  categories: {slug: string; translations: {langCode: string; name: string}[]}[]
  verified?: boolean
  studentCount: number
  callCount: number
  totalHours: number
  audience: Audience
  onChessBooking: (open: (() => void) | null) => void
  children: ReactNode
}

function login(serviceId?: string) {
  const target = new URL(location.href)
  if (serviceId) target.searchParams.set('openService', serviceId)
  else target.searchParams.delete('openService')
  window.location.assign(authLink('/login', target.pathname + target.search))
}

export function Storefront({
  teacherId,
  name,
  avatarUrl,
  bio,
  categories,
  verified,
  studentCount,
  callCount,
  totalHours,
  audience,
  onChessBooking,
  children
}: Props) {
  const locale = useLocale()
  const label = offerCopy(locale)
  const t = useTranslations('dashboard')
  const retry = useTranslations('tutorOffer')
  const c = useCopy()
  const {student, viewerId, rating, reviews, experience, languages} = audience
  const owner = teacherId === viewerId
  const {data, isPending, refetch} = useOffers(teacherId, viewerId)
  const visible = owner ? data?.filter((item) => !item.isPersonal) : data
  const [booked, setBooked] = useState(audience.pending)
  const [open, setOpen] = useState<Service | null>(null)
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState('offers')
  const [menu, setMenu] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  function show(key: string) {
    setMenu(false)
    setTab(key)
    heading.current?.focus({preventScroll: true})
    window.scrollTo({top: 0, behavior: 'instant'})
  }
  const opened = useRef(false)
  const subjects = categories.map(
    (c) => c.translations.find((tr) => tr.langCode === locale)?.name || c.translations[0]?.name || c.slug
  )
  const canChat = !viewerId || owner || student

  useEffect(() => {
    if (opened.current || !student || !data) return
    const id = new URLSearchParams(location.search).get('openService')
    const match = data.find((item) => item.id === id)
    if (match) {
      opened.current = true
      if (!booked.includes(match.id)) setOpen(match)
    }
  }, [student, data, booked])

  const chessOffer = visible?.find((item) => item.category?.slug === 'chess' && !booked.includes(item.id))
  useEffect(() => {
    onChessBooking(
      chessOffer && (student || !viewerId) ? () => (student ? setOpen(chessOffer) : login(chessOffer.id)) : null
    )
  }, [chessOffer, viewerId, student, onChessBooking])

  async function chat() {
    if (owner) return void toast.info(label('previewMessage'))
    if (!viewerId) return login()
    setBusy(true)
    try {
      const res = await fetch('/api/chat/conversations', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({otherId: teacherId, profileEnquiry: true})
      })
      if (res.status === 401) return login()
      if (res.status === 429) {
        setBusy(false)
        return void toast.error(label('limit'))
      }
      const json = await res.json()
      if (!res.ok || !json.conversation?.id) throw Error()
      location.assign('/chats?conversationId=' + encodeURIComponent(json.conversation.id))
    } catch {
      toast.error(t('contactFailed'))
      setBusy(false)
    }
  }

  const sections = [
    {key: 'offers', title: label('offers'), icon: Tag},
    {key: 'about', title: t('aboutLabel'), icon: UserRound},
    {key: 'reviews', title: t('reviewsTitle'), icon: Star},
    {key: 'materials', title: label('materials'), icon: BookOpen}
  ]
  function contact(short = false) {
    return (
      canChat && (
        <button type='button' className={s.outlined} disabled={busy} onClick={chat} aria-label={t('contactTutor')}>
          <MessageCircle size={18} aria-hidden />
          {short ? label('write') : t('contactTutor')}
        </button>
      )
    )
  }
  return (
    <div className={st.scope} data-profile-variant='B'>
      <div className={st.layout}>
        <aside className={st.side}>
          <div className={st.identity}>
            <StudentAvatar name={name} avatarUrl={avatarUrl} size={52} />
            <div className={st.name}>
              <b>{name}</b>
              <small>{c('tutor')}</small>
            </div>
            <div className={st.mobile}>
              {contact(true)}
              <button
                type='button'
                className={st.edit}
                aria-label={c('menu')}
                aria-expanded={menu}
                onClick={() => setMenu(!menu)}
              >
                {menu ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>
          <div className={view.contact}>{contact()}</div>
          <nav className={st.nav} data-open={menu} aria-label={name}>
            {sections.map(({key, title, icon: Icon}) => (
              <button
                type='button'
                className={st.navItem}
                key={key}
                aria-current={tab === key ? 'page' : undefined}
                onClick={() => show(key)}
              >
                <Icon aria-hidden />
                {title}
                {key === 'reviews' && reviews > 0 && <small>{reviews}</small>}
              </button>
            ))}
            <Link href='/teachers' className={st.navItem}>
              <ArrowLeft aria-hidden />
              {c('catalog')}
            </Link>
            {(student || owner) && (
              <Link
                href={owner ? '/teacher-profile?profileVariant=B' : '/student-profile?profileVariant=B'}
                className={st.navItem}
              >
                <Calendar aria-hidden />
                {owner ? label('own') : label('lessons')}
              </Link>
            )}
          </nav>
        </aside>
        <div className={st.content}>
          <div className={st.heading}>
            <h1 ref={heading} tabIndex={-1}>
              {name} {verified && <VerifiedBadge tooltip={t('identityVerified')} size={23} />}
            </h1>
            {tab !== 'offers' && (
              <button className={s.link} onClick={() => show('offers')}>
                {label('choose')} <ChevronRight size={17} />
              </button>
            )}
          </div>
          {tab === 'offers' && (
            <>
              <div className={view.intro}>
                {!!subjects.length && <strong>{subjects.join(', ')}</strong>}
                <div className={view.facts}>
                  {!!languages.length && (
                    <span title={t('teachingLanguage')}>
                      <Languages size={17} aria-hidden />
                      {languages
                        .map((code) => TEACHER_LANGUAGES.find((l) => l.code === code)?.native || code)
                        .join(', ')}
                    </span>
                  )}
                  {totalHours > 0 && (
                    <span>
                      <Video size={17} aria-hidden />
                      {totalHours} {t('createService.hourUnit')}
                    </span>
                  )}
                  {experience && (
                    <button onClick={() => show('about')}>
                      <GraduationCap size={18} aria-hidden />
                      {experience}
                    </button>
                  )}
                  {rating !== null && (
                    <button onClick={() => show('reviews')}>
                      <Star size={16} aria-hidden fill='currentColor' />
                      {rating.toLocaleString(locale, {maximumFractionDigits: 1})} · {t('reviewsTitle')} ({reviews})
                    </button>
                  )}
                </div>
                {bio && <p>{bio}</p>}
                <button className={s.link} onClick={() => show('about')}>
                  {t('aboutLabel')} <ChevronRight size={16} aria-hidden />
                </button>
              </div>
              <section className={s.offers}>
                <h2>{label('offers')}</h2>
                {isPending ? (
                  <p>{t('loading')}</p>
                ) : !visible ? (
                  <div className={s.bar}>
                    {label('noSave')}
                    <button className={s.outlined} onClick={() => void refetch()}>
                      {retry('retry')}
                    </button>
                  </div>
                ) : !visible.length ? (
                  <div className={view.empty}>
                    <b>{label('closed')}</b>
                    {canChat && <p>{label('ask')}</p>}
                    <Link className={s.link} href='/teachers'>
                      <ArrowLeft size={16} />
                      {c('catalog')}
                    </Link>
                  </div>
                ) : (
                  <div className={view.lessons}>
                    {visible.map((item) => (
                      <OfferCard
                        key={item.id}
                        service={item}
                        pending={booked.includes(item.id)}
                        onAction={
                          booked.includes(item.id)
                            ? undefined
                            : () => {
                                if (!viewerId) login(item.id)
                                else if (student) setOpen(item)
                                else toast.info(owner ? label('previewOnly') : t('teachersCannotBook'))
                              }
                        }
                      />
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
          {tab === 'about' && (
            <section className={view.about}>
              <h2>{t('aboutLabel')}</h2>
              {children}
            </section>
          )}
          {tab === 'reviews' && (
            <section className={view.reviews}>
              <PublicReviewsSidebar teacherId={teacherId} readOnly={owner} />
            </section>
          )}
          {tab === 'materials' && (
            <section className={view.materials}>
              <h2>{label('materials')}</h2>
              <DashboardCenter
                materialsOnly
                statsId={teacherId}
                studentCount={studentCount}
                callCount={callCount}
                totalHours={totalHours}
              />
            </section>
          )}
        </div>
        <BookServiceModal
          open={!!open}
          service={open}
          onClose={() => setOpen(null)}
          onBooked={(id) => setBooked((ids) => [...ids, id])}
        />
      </div>
    </div>
  )
}
