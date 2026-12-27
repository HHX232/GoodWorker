'use client'

import {useLocale, useTranslations} from 'next-intl'
import {useEffect, useState} from 'react'
import Image from 'next/image'
import Link from 'next/link'
import {ArrowRight, ArrowUpRight, Clock3, Eye, Video} from 'lucide-react'
import {todayFont} from '@/shared/lib/today/todayFont'
import {SubjectField, DurationField} from './OfferFields'
import {TutorAction} from '../TutorAction'
import s from './TutorOffer.module.scss'

import {useOfferSubject} from '../offerOptions'

const headlines = [
  ['headline', 'highlight'],
  ['time', 'timeEnd'],
  ['lessons', 'lessonsEnd'],
  ['rate', 'rateEnd'],
  ['book', 'bookEnd'],
  ['teach', 'teachEnd']
] as const
const headlineKey = 'gw:dev:tutor-offer-headline'

function Headline({lines}: {lines: readonly [string, string]}) {
  const t = useTranslations('tutorOffer')
  return (
    <h1>
      {t(lines[0])}{' '}
      <span>
        {t(lines[1])}
        <svg aria-hidden="true" viewBox="0 0 420 20" fill="none" preserveAspectRatio="none">
          <path d="M4 13Q152 -1 416 7M41 17Q211 6 364 13" stroke="#ffbf20" strokeWidth="5" strokeLinecap="round" />
        </svg>
      </span>
    </h1>
  )
}

function DevHeadline() {
  const t = useTranslations('tutorOffer')
  const [active, setActive] = useState(0)

  useEffect(() => {
    try {
      const saved = Number(sessionStorage.getItem(headlineKey))
      if (Number.isInteger(saved) && headlines[saved]) setActive(saved)
    } catch {
      // При запрете хранилища оставляем базовый заголовок.
    }
  }, [])

  function select(index: number) {
    setActive(index)
    try {
      sessionStorage.setItem(headlineKey, String(index))
    } catch {
      // Выбор останется в памяти до перезагрузки.
    }
  }

  return (
    <>
      <div className={s.headlineTabs} role="tablist" aria-label={t('tabs')}>
        {t('tabLabel')}
        {headlines.map((lines, index) => (
          <button
            key={index}
            type="button"
            role="tab"
            id={`headline-tab-${index}`}
            aria-controls="headline-panel"
            aria-selected={index === active}
            tabIndex={index === active ? 0 : -1}
            title={lines.map(key => t(key)).join(' ')}
            onClick={() => select(index)}
            onKeyDown={event => {
              const count = headlines.length
              let next
              switch (event.key) {
                case 'ArrowRight': next = (index + 1) % count; break
                case 'ArrowLeft': next = (index + count - 1) % count; break
                case 'Home': next = 0; break
                case 'End': next = count - 1; break
                default: return
              }
              event.preventDefault()
              select(next)
              document.getElementById(`headline-tab-${next}`)?.focus()
            }}
          >
            {index + 1}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="headline-panel" aria-labelledby={`headline-tab-${active}`} tabIndex={0}>
        <Headline lines={headlines[active]} />
      </div>
    </>
  )
}

function Preview({subject, duration, price}: {subject: string; duration: number; price: string}) {
  const t = useTranslations('tutorOffer')
  const locale = useLocale()
  return (
    <div className={s.collage}>
      <Image src="/promo/tutor-c.webp" width={1104} height={736} alt="" unoptimized priority />
      <svg className={s.doodles} aria-hidden="true" viewBox="0 0 600 460" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path stroke="#ffb512" strokeWidth="8" d="M118 109 83 105 M127 84 99 56 M153 68 148 34" />
        <path fill="#ffc632" d="M57 159q4 29 30 31-27 4-30 32-3-28-30-32 26-3 30-31M527 390q2 21 24 24-21 2-24 24-3-22-23-24 21-4 23-24" />
        <g stroke="currentColor" strokeWidth="4">
          <path fill="#fff" d="m435 87 111-43-42 96-20-32-30 26 6-37z" />
          <path fill="#c6f7e3" d="m454 134 6-37 86-53-62 64z" />
          <path d="m484 108 62-64" />
          <path strokeDasharray="7 10" d="M443 145c-45 54 63 77 98 50 31-24-20-44-13-2 2 15 18 27 48 32" />
        </g>
      </svg>
      <div role="status" aria-label={t('studentView')} className={s.preview}>
        <div className={s.caption}><Eye aria-hidden size={17} /> {t('studentView')}</div>
        <strong title={subject}>{subject}</strong>
        <div className={s.details}>
          <span><Clock3 size={17} aria-hidden />{t('minutes', {count: duration})}</span>
          <span><Video size={18} aria-hidden />{t('online')}</span>
          <b>{price ? Number(price).toLocaleString(locale, {style: 'currency', currency: 'BYN', currencyDisplay: 'code', maximumFractionDigits: 0}) : '—'}</b>
        </div>
      </div>
    </div>
  )
}

export function TutorOffer({children}: {children: React.ReactNode}) {
  const t = useTranslations('tutorOffer')
  const locale = useLocale()
  const catalog = useOfferSubject(undefined, true)
  const {subject} = catalog
  const [duration, setDuration] = useState(60)
  const [price, setPrice] = useState('40')
  const validPrice = /^[1-9]\d{0,3}$/.test(price)
  const draft = validPrice && subject ? {subject: subject.name, categoryId: subject.id, duration, price: Number(price)} : undefined

  return (
    <main className={`${todayFont.variable} ${s.page}`} lang={locale}>
      <section className={s.hero}>
        <div className={s.intro}>
          {process.env.NODE_ENV === 'development' ? <DevHeadline /> : <Headline lines={headlines[0]} />}
          <p>{t.rich('intro', {strong: text => <strong>{text}</strong>})}</p>
        </div>
        <Preview subject={subject?.name || t('yourSubject')} duration={duration} price={validPrice ? price : ''} />
        <div>
          <div className={s.fields}>
            <SubjectField {...catalog} />
            <DurationField value={duration} onChange={setDuration} />
            <label>
              {t('price')}
              <span>
                <input
                  inputMode="numeric"
                  aria-label={t('priceCurrency')}
                  value={price}
                  aria-invalid={!validPrice}
                  aria-describedby={validPrice ? undefined : 'price-error'}
                  onChange={event => setPrice(event.target.value)}
                />
                <b aria-hidden>BYN</b>
              </span>
            </label>
          </div>
          {!validPrice && <p id="price-error" className={s.error} role="alert">{t('priceError')}</p>}
          <TutorAction className={s.cta} intent="offer" draft={draft} disabled={!draft}>
            {t('post')} <ArrowRight size={21} aria-hidden />
          </TutorAction>
        </div>
      </section>
      {children}
      <section className={s.journey}>
        <h2>{t('journey')}</h2>
        <Link href="/info-teachers/board" prefetch={false}>
          {t('board')} <ArrowUpRight size={20} aria-hidden />
        </Link>
        <ol className={s.steps}>
          <li>
            <svg aria-hidden="true" viewBox="0 0 100 80">
              <g transform="rotate(-8 52 38)">
                <rect x="23" y="13" width="56" height="52" rx="8" fill="white" />
                <path d="M23 29V21q0-8 8-8h40q8 0 8 8v8Z" fill="#bea2ff" />
                <path d="M37 8v11M65 8v11M34 40h4m9 0h4M34 51h4m9 0h4" />
              </g>
              <circle cx="70" cy="55" r="15" fill="#ffcf4b" />
              <path d="m64 55 5 5 8-10" />
            </svg>
            <h3>{t('schedule')}</h3>
            <p>{t('scheduleBody')}</p>
          </li>
          <li>
            <svg aria-hidden="true" viewBox="0 0 100 80">
              <rect x="16" y="13" width="66" height="46" rx="6" fill="white" />
              <path d="M49 59v10m-15 0h30" />
              <path d="M26 48 43 23l12 25Z" fill="#ffcf4b" />
              <g transform="rotate(8 75 50)">
                <path d="m81 45 11-6v23l-11-6" fill="white" />
                <rect x="58" y="38" width="23" height="25" rx="5" fill="#bea2ff" />
              </g>
            </svg>
            <h3>{t('explain')}</h3>
            <p>{t('explainBody')}</p>
          </li>
          <li>
            <svg aria-hidden="true" viewBox="0 0 100 80">
              <g transform="rotate(8 52 38)">
                <rect x="25" y="9" width="47" height="60" rx="5" fill="white" />
                <path d="M20 20h10M20 32h10M20 44h10M20 56h10M40 23h21M40 34h17M40 45h11" />
              </g>
              <path d="m51 66 3-13 25-27 10 9-26 27Z" fill="#a2edcd" />
              <path d="m54 53 9 9M73 33l9 8" />
            </svg>
            <h3>{t('share')}</h3>
            <p>{t('shareBody')}</p>
          </li>
        </ol>
      </section>
    </main>
  )
}
