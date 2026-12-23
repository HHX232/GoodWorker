'use client'

import {useTranslations} from 'next-intl'
import {ArrowLeft} from 'lucide-react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import s from './Board.module.scss'

const CallWhiteboard = dynamic(
  () => import('@/widgets/VideoRoom/CallWhiteboard/CallWhiteboard').then(module => module.CallWhiteboard),
  {ssr: false, loading: BoardLoading}
)

function BoardLoading() {
  const t = useTranslations('tutorLesson')
  return <p role="status">{t('loading')}</p>
}

function localOnly() {}

export default function BoardPage() {
  const t = useTranslations('tutorLesson')
  return (
    <main className={s.page}>
      <header>
        <Link href={process.env.NODE_ENV === 'production' ? '/info-teachers' : '/info-teachers/lesson'} prefetch={false}><ArrowLeft size={18} aria-hidden />{t('back')}</Link>
        <span>{t('unsaved')}</span>
      </header>
      <div className={s.canvas}>
        <CallWhiteboard remoteElements={null} remoteFiles={null} onBroadcast={localOnly} isVip={false} isAdmin={false} />
      </div>
    </main>
  )
}
