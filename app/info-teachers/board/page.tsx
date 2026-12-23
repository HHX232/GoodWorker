'use client'

import {ArrowLeft} from 'lucide-react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import s from './Board.module.scss'

const CallWhiteboard = dynamic(
  () => import('@/widgets/VideoRoom/CallWhiteboard/CallWhiteboard').then(module => module.CallWhiteboard),
  {ssr: false, loading: () => <p role="status">Загружаем доску…</p>}
)

function localOnly() {}

export default function BoardPage() {
  return (
    <main className={s.page}>
      <header>
        <Link href={process.env.NODE_ENV === 'production' ? '/info-teachers' : '/info-teachers/lesson'} prefetch={false}><ArrowLeft size={18} aria-hidden />Назад</Link>
        <span>Рисунок не сохраняется</span>
      </header>
      <div className={s.canvas}>
        <CallWhiteboard remoteElements={null} remoteFiles={null} onBroadcast={localOnly} isVip={false} isAdmin={false} />
      </div>
    </main>
  )
}
