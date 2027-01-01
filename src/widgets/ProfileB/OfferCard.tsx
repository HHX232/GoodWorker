'use client'

import {useLocale, useTranslations} from 'next-intl'
import {Clock3, Pencil, Trash2} from 'lucide-react'
import {covers, offerCopy, placeholder} from './offerCopy'
import s from './Offers.module.scss'

export type Service = {
  id: string
  title: string
  description?: string | null
  photoUrl: string | null
  category?: {id?: string; slug?: string; translations: {langCode: string; name: string}[]} | null
  duration: number
  timeFrom: string
  timeTo: string
  isGroup: boolean
  price: number
  currency?: string
  isPersonal?: boolean
  targetStudent?: {id: string; name: string} | null
  promoCodes?: {code: string; discount: number}[]
}

export function OfferCard({
  service,
  compact,
  owner,
  onExpand,
  onAction,
  onDelete,
  pending
}: {
  service: Service
  compact?: boolean
  owner?: boolean
  pending?: boolean
  onExpand?: () => void
  onAction?: () => void
  onDelete?: () => void
}) {
  const locale = useLocale()
  const t = useTranslations('dashboard')
  const label = offerCopy(locale)
  const {
    id,
    title,
    photoUrl,
    price,
    currency,
    duration,
    isGroup,
    timeFrom,
    timeTo,
    description,
    category,
    targetStudent,
    isPersonal
  } = service
  const image = photoUrl || placeholder(id)
  const coverIndex = covers.indexOf(image)
  const subject = category?.translations.find((tr) => tr.langCode === locale)?.name || category?.translations[0]?.name
  const mode = isGroup ? label('group') : label('one')
  return (
    <article className={compact ? s.compact : s.card}>
      {onExpand && <button className={s.open} aria-label={title} onClick={onExpand} type='button' />}
      <div className={s.image} data-cover={coverIndex}>
        <img
          src={image}
          alt=''
          loading='lazy'
          referrerPolicy='no-referrer'
          onError={(e) => {
            const img = e.currentTarget
            if (img.getAttribute('src') === placeholder(id)) return
            img.src = placeholder(id)
            img.parentElement!.dataset.cover = String(covers.indexOf(placeholder(id)))
          }}
        />
      </div>
      <div className={s.text}>
        <h3>{title}</h3>
        <span className={s.mode}>
          {mode} · {duration} {t('createService.minUnit')}
          {!compact && subject && ' · ' + subject}
        </span>
        {isPersonal && (
          <span>
            {owner ? label('private') : t('personalOffer')}
            {owner && targetStudent && ' · ' + targetStudent.name}
          </span>
        )}
        {!compact && description && <p>{description}</p>}
        <span className={s.range} title={label('schedule')}>
          <Clock3 size={16} aria-hidden />
          {timeFrom} – {timeTo}
        </span>
        {!compact &&
          owner &&
          service.promoCodes?.map((p) => (
            <span key={p.code}>
              {p.code} · −{p.discount}%
            </span>
          ))}
        {pending && <strong role='status'>{label('pending')}</strong>}
      </div>
      <div className={s.footer}>
        <div>
          <b>
            {price.toLocaleString(locale)} {currency ?? 'BYN'}
          </b>
          {!compact && <small>{label('each')}</small>}
        </div>
        {onDelete && (
          <button
            type='button'
            className={s.remove}
            onClick={onDelete}
            aria-label={t('deleteItem') + ' · ' + title}
            title={t('deleteItem')}
          >
            <Trash2 size={17} />
          </button>
        )}
        {onAction && (
          <button type='button' className={owner ? (compact ? s.link : s.outlined) : s.primary} onClick={onAction}>
            {owner ? (
              <>
                <Pencil size={15} aria-hidden />
                {t('change')}
              </>
            ) : (
              label('book')
            )}
          </button>
        )}
      </div>
    </article>
  )
}
