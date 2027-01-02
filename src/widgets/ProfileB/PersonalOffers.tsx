'use client'

import Link from 'next/link'
import {useSession} from 'next-auth/react'
import {useLocale, useTranslations} from 'next-intl'
import {useQuery, useQueryClient} from '@tanstack/react-query'
import {useState} from 'react'
import {toast} from 'sonner'
import {Clock3, Check, X} from 'lucide-react'
import type {ProfileApiResponse} from '@/_pages/StudentDashboard/StudentDashboard'
import {StudentAvatar} from './StudentAvatar'
import {useCopy} from './copy'
import s from './PersonalOffers.module.scss'

const messages = {
  unavailable: [
    'Не удалось загрузить предложения.',
    'Could not load offers.',
    'प्रस्ताव लोड नहीं हो सके।',
    '无法加载邀请。'
  ],
  decline: ['Отклонить', 'Decline', 'अस्वीकार करें', '拒绝'],
  confirm: ['Подтвердить отказ', 'Confirm decline', 'अस्वीकृति की पुष्टि करें', '确认拒绝'],
  declined: ['Предложение отклонено', 'Offer declined', 'प्रस्ताव अस्वीकार किया गया', '已拒绝邀请'],
  accepted: ['Предложение принято', 'Offer accepted', 'प्रस्ताव स्वीकार किया गया', '已接受邀请'],
  failed: [
    'Не удалось сохранить ответ. Попробуйте ещё раз.',
    'Could not save your reply. Try again.',
    'उत्तर सहेजा नहीं गया। फिर कोशिश करें।',
    '无法保存答复，请重试。'
  ],
  expired: [
    'По этому предложению уже есть ответ',
    'This offer has already been answered',
    'इस प्रस्ताव का उत्तर पहले ही दिया जा चुका है।',
    '此邀请已有答复'
  ],
  empty: [
    'Новых личных предложений пока нет',
    'No new personal offers yet',
    'अभी कोई नया व्यक्तिगत प्रस्ताव नहीं है',
    '暂无新的专属邀请'
  ],
  group: ['В группе', 'Group', 'समूह में', '小组课'],
  solo: ['Индивидуально', 'One-to-one', 'व्यक्तिगत', '一对一']
}

export function useStudentProfile() {
  const {data: session} = useSession()
  const id = session?.user?.id
  return useQuery<ProfileApiResponse>({
    queryKey: ['studentProfile', id],
    enabled: !!id,
    queryFn: async ({signal}) => {
      const result = await fetch('/api/student/profile', {signal, cache: 'no-store'})
      if (!result.ok) throw Error('Profile unavailable')
      return result.json()
    },
    staleTime: 15000,
    retry: 1
  })
}

type Offer = ProfileApiResponse['personalServices'][number]

function Invitation({offer}: {offer: Offer}) {
  const t = useTranslations('dashboard')
  const c = useCopy()
  const locale = useLocale()
  const l = (key: keyof typeof messages) => messages[key][['ru', 'en', 'hi', 'zh'].indexOf(locale)] ?? messages[key][1]
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const query = useQueryClient()
  const {data: session} = useSession()
  async function reply(answer: 'accept' | 'decline') {
    if (busy) return
    setBusy(true)
    try {
      const res = await fetch('/api/services/' + encodeURIComponent(offer.id) + '/' + answer, {method: 'POST'})
      if (!res.ok && res.status !== 409) throw Error()
      const key = ['studentProfile', session?.user?.id]
      await query.cancelQueries({queryKey: key})
      query.setQueryData<ProfileApiResponse>(
        key,
        (data) => data && {...data, personalServices: data.personalServices.filter((s) => s.id !== offer.id)}
      )
      void query.invalidateQueries({queryKey: key})
      void query.invalidateQueries({queryKey: ['profileOffers', offer.teacher.id]})
      toast(res.status === 409 ? l('expired') : l(answer === 'accept' ? 'accepted' : 'declined'))
    } catch {
      toast.error(l('failed'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <article className={s.card}>
      <div>
        <Link href={'/users/' + encodeURIComponent(offer.teacher.id) + '?profileVariant=B'} className={s.person}>
          <StudentAvatar name={offer.teacher.name} avatarUrl={offer.teacher.avatarUrl} size={32} />
          {offer.teacher.name}
        </Link>
        <h3>{offer.title}</h3>
        {offer.description && <p>{offer.description}</p>}
        <div className={s.info}>
          <b>
            {offer.price.toLocaleString(locale)} {offer.currency}
          </b>
          <span>{l(offer.isGroup ? 'group' : 'solo')}</span>
          <span>
            <Clock3 size={15} />
            {offer.duration} {t('minutes')}
          </span>
          <span>
            {offer.timeFrom} – {offer.timeTo}
          </span>
        </div>
      </div>
      <div className={s.actions} aria-busy={busy}>
        {confirm ? (
          <>
            <button type='button' disabled={busy} onClick={() => setConfirm(false)}>
              {c('cancel')}
            </button>
            <button type='button' className={s.reject} disabled={busy} onClick={() => void reply('decline')}>
              {l('confirm')}
            </button>
          </>
        ) : (
          <>
            <button type='button' disabled={busy} onClick={() => setConfirm(true)}>
              <X size={16} />
              {l('decline')}
            </button>
            <button type='button' className={s.primary} disabled={busy} onClick={() => void reply('accept')}>
              <Check size={16} />
              {t('acceptBtn')}
            </button>
          </>
        )}
      </div>
    </article>
  )
}

export function PersonalOffers({compact = false}: {compact?: boolean}) {
  const {data, isPending, isError, refetch} = useStudentProfile()
  const c = useCopy()
  const t = useTranslations('dashboard')
  const index = ['ru', 'en', 'hi', 'zh'].indexOf(useLocale())
  if (isError)
    return (
      <p role='alert'>
        {messages.unavailable[index] ?? messages.unavailable[1]}{' '}
        <button type='button' onClick={() => void refetch()}>
          {c('retry')}
        </button>
      </p>
    )
  if (isPending) return <p aria-busy>{t('loading')}</p>
  if (!data.personalServices.length)
    return compact ? null : (
      <div className={s.empty}>
        <p>{messages.empty[index] ?? messages.empty[1]}</p>
        <Link href='/teachers' className={s.primary}>
          {c('find')}
        </Link>
      </div>
    )
  return (
    <section className={s.list}>
      {compact && <h2>{t('personalOffers')}</h2>}
      {data.personalServices.map((offer) => (
        <Invitation key={offer.id} offer={offer} />
      ))}
    </section>
  )
}
