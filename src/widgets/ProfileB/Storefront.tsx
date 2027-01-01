'use client'

import {useLocale, useTranslations} from 'next-intl'
import {useEffect, useRef, useState, type ReactNode} from 'react'
import {ChevronRight, Languages, MessageCircle, Video} from 'lucide-react'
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
import s from './Offers.module.scss'
import st from './Workspace.module.scss'

export type Audience = {
  viewerId: string
  student: boolean
  linked: boolean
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

function login() {
  window.location.assign(authLink('/login', location.pathname + location.search))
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
  const {student, viewerId, linked, languages} = audience
  const owner = teacherId === viewerId
  const {data, isPending, refetch} = useOffers(teacherId, viewerId)
  const visible = owner ? data?.filter((item) => !item.isPersonal) : data
  const [booked, setBooked] = useState(audience.pending)
  const [open, setOpen] = useState<Service | null>(null)
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState('offers')
  const opened = useRef(false)
  const subjects = categories.map(
    (c) => c.translations.find((tr) => tr.langCode === locale)?.name || c.translations[0]?.name || c.slug
  )
  const canChat = !viewerId || owner || (student && (linked || booked.length > 0 || visible?.length === 0))

  useEffect(() => {
    if (opened.current || !student || !data) return
    const id = new URLSearchParams(location.search).get('openService')
    const match = data.find((item) => item.id === id)
    if (match) {
      opened.current = true
      setOpen(match)
    }
  }, [student, data])

  const chessOffer = visible?.find((item) => item.category?.slug === 'chess')
  useEffect(() => {
    onChessBooking(chessOffer && (student || !viewerId) ? () => (student ? setOpen(chessOffer) : login()) : null)
  }, [chessOffer, viewerId, student, onChessBooking])

  async function chat() {
    if (owner) return void toast.info(label('previewOnly'))
    if (!viewerId) return login()
    setBusy(true)
    try {
      const res = await fetch('/api/chat/conversations', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({otherId: teacherId, profileEnquiry: true})
      })
      const json = await res.json()
      if (!res.ok || !json.conversation?.id) throw Error()
      location.assign('/chats?conversationId=' + encodeURIComponent(json.conversation.id))
    } catch {
      toast.error(t('contactFailed'))
      setBusy(false)
    }
  }

  return (
    <div className={st.scope}>
      <div className={s.store}>
        <section className={s.hero}>
          {avatarUrl ? (
            <img src={avatarUrl} alt='' className={s.portrait} />
          ) : (
            <span className={s.portrait}>{name[0]}</span>
          )}
          <div>
            <h1>
              {name} {verified && <VerifiedBadge tooltip={t('identityVerified')} size={23} />}
            </h1>
            {subjects.length > 0 && <strong>{subjects.join(', ')}</strong>}
            {bio && <p>{bio}</p>}
            <div className={s.facts}>
              {!!languages.length && (
                <span>
                  <Languages size={17} />
                  {languages.map((code) => TEACHER_LANGUAGES.find((l) => l.code === code)?.native || code).join(', ')}
                </span>
              )}
              {totalHours > 0 && (
                <span>
                  <Video size={17} />
                  {totalHours} {t('createService.hourUnit')}
                </span>
              )}
            </div>
          </div>
          <div className={s.ctas}>
            {canChat && (
              <button className={s.outlined} disabled={busy} onClick={chat}>
                <MessageCircle size={18} />
                {t('contactTutor')}
              </button>
            )}
            {student && (
              <Link href='/student-profile?profileVariant=B' className={s.link}>
                {label('lessons')}
                <ChevronRight size={17} />
              </Link>
            )}
            {owner && (
              <Link href='/teacher-profile?profileVariant=B' className={s.link}>
                {label('own')}
                <ChevronRight size={17} />
              </Link>
            )}
          </div>
        </section>
        <nav className={s.tabs}>
          {Object.entries({
            offers: label('offers'),
            about: t('aboutLabel'),
            reviews: t('reviewsTitle'),
            materials: label('materials')
          }).map(([key, title]) => (
            <button type='button' key={key} aria-pressed={tab === key} onClick={() => setTab(key)}>
              {title}
            </button>
          ))}
        </nav>
        {tab === 'offers' && (
          <section className={s.offers}>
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
              <p>{label('closed')}</p>
            ) : (
              <div className={s.grid}>
                {visible.map((item) => (
                  <OfferCard
                    key={item.id}
                    service={item}
                    pending={booked.includes(item.id)}
                    onAction={() => {
                      if (!viewerId) login()
                      else if (student) setOpen(item)
                      else toast.info(owner ? label('previewOnly') : t('teachersCannotBook'))
                    }}
                  />
                ))}
              </div>
            )}
          </section>
        )}
        {tab === 'about' && children}
        {tab === 'reviews' && <PublicReviewsSidebar teacherId={teacherId} />}
        {tab === 'materials' && (
          <DashboardCenter
            materialsOnly
            statsId={teacherId}
            studentCount={studentCount}
            callCount={callCount}
            totalHours={totalHours}
          />
        )}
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
