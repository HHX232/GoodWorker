'use client'

import { sendSiteActivity } from '@/shared/lib/sendSiteActivity'
import { useQuery } from '@tanstack/react-query'
import { FileCheck2Icon, Trash2Icon } from 'lucide-react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { formatClock } from '../LectureWorkspace/format'
import { useStartLecture } from './useStartLecture'
import { HeroStudio } from '@/_pages/PublickPages/LectureLanding/HeroStudio'
import { LectureUpload, useLectureUpload } from './LectureUpload'
import { authLink } from '@/shared/lib/authReturn'
import styles from './LectureHome.module.scss'

interface LectureListItem {
  id: string
  title: string
  status: 'RECORDING' | 'FINALIZING' | 'READY'
  recordedMs: number
  costKopecks: number
  fileId: string | null
  createdAt: string
  updatedAt: string
}

interface ListResponse {
  lectures: LectureListItem[]
  access: boolean
  sttConfigured: boolean
  isAdmin: boolean
}

/**
 * /lecture — one big button. The click creates the lecture AND starts the
 * microphone in the same user gesture (Safari needs that for the audio
 * context), then moves to /lecture/[id] while the recorder keeps running.
 */
export function LectureHome({ userId, guestFileUsed }: { userId: string | null; guestFileUsed: boolean }) {
  const t = useTranslations('lecture')
  const locale = useLocale()
  const viewed = useRef(false)
  useEffect(() => {
    if (viewed.current) return
    viewed.current = true
    sendSiteActivity('notes_view')
  }, [])
  const upload = useLectureUpload(!!userId, guestFileUsed)
  const camera = useRef<HTMLInputElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [title, setTitle] = useState('')
  const [keepAudio, setKeepAudio] = useState(false)
  const { start, starting } = useStartLecture(!!userId, () => dialog.current?.showModal(), title, keepAudio)
  const list = useQuery({ queryKey: ['lectures', userId], enabled: !!userId, queryFn: async () => {
    const res = await fetch('/api/lecture')
    if (!res.ok) throw Error('LECTURE_LIST_FAILED')
    return res.json() as Promise<ListResponse>
  } })
  const data = list.data

  const remove = async (id: string) => {
    if (!window.confirm(t('deleteConfirm'))) return
    const res = await fetch(`/api/lecture/${id}`, { method: 'DELETE' })
    if (res.ok) list.refetch()
    else toast.error(t('deleteFailed'))
  }

  const blocked = !!data && (!data.access || !data.sttConfigured)

  const startDisabled = starting || upload.busy || (!!userId && (blocked || !data))
  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.actions}>
          <h1>Создать <span>конспект</span></h1>
          <p>Запишите лекцию, загрузите файл или задайте тему. Готовый конспект можно править и распечатать.</p>
          <form id="lecture-record" onSubmit={event => {
            event.preventDefault()
            if (!startDisabled) void start()
            else event.currentTarget.scrollIntoView({block: 'center'})
          }}>
            <button type="submit" className={styles.start} disabled={startDisabled}>
              {starting ? t('starting') : t('start')}
            </button>
          </form>
          {list.isError && <p role="alert">Не удалось проверить доступ к записи. <button onClick={() => list.refetch()}>Повторить</button></p>}
          {userId && data && !data.access && <p role="status">Запись недоступна для этого аккаунта.</p>}
          {data && !data.sttConfigured && <p role="status">{t('sttNotConfigured')}</p>}
          <div className={styles.divider}>или</div>
          <LectureUpload signedIn={!!userId} upload={upload} starting={starting} />
          {userId && <details><summary>Настройки записи</summary>
            <input className={styles.input} value={title} onChange={e=>setTitle(e.target.value)} placeholder={t('titlePlaceholder')} maxLength={200}/>
            <label className={styles.toggle}><input type="checkbox" checked={keepAudio} onChange={e=>setKeepAudio(e.target.checked)}/>{t('keepAudio')}</label>
          </details>}
        </div>
        <input hidden ref={camera} type="file" capture="environment" accept="image/jpeg,image/png,image/webp"
          onChange={event => {
            void upload.processFiles(event.target.files)
            event.target.value = ''
          }} />
        <HeroStudio onPhoto={() => camera.current?.click()} disabled={upload.disabled || starting}
          onStart={start} startDisabled={startDisabled}
          photoStatus={upload.busy ? 'Готовим конспект…' : upload.error} />
      </section>
      <dialog ref={dialog} className={styles.dialog} aria-labelledby="lecture-login">
        <h2 id="lecture-login">Войдите, чтобы записать лекцию</h2>
        <p>После входа или регистрации вы вернётесь на эту страницу.</p>
        <Link href={authLink('/register','/lecture')}>Зарегистрироваться</Link>
        <Link href={authLink('/login','/lecture')}>Войти</Link>
        <form method="dialog"><button>Закрыть</button></form>
      </dialog>

      {userId && <section className={styles.listSection}>
        <h2 className={styles.listTitle}>{t('myLectures')}</h2>
        {list.isError ? <button onClick={()=>list.refetch()}>Повторить загрузку лекций</button> : !data ? (
          <div className={styles.skeleton} />
        ) : data.lectures.length === 0 ? (
          <p className={styles.empty}>{t('noLectures')}</p>
        ) : (
          <ul className={styles.list}>
            {data.lectures.map(l => (
              <li key={l.id} className={styles.card}>
                <Link href={`/lecture/${l.id}`} className={styles.cardLink}>
                  <span className={styles.cardTitle}>{l.title || t('untitled')}</span>
                  <span className={styles.cardMeta}>
                    {new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(l.createdAt))}
                    {' · '}{formatClock(l.recordedMs)}
                  </span>
                  <span className={styles.cardFoot}>
                    <span className={`${styles.chip} ${l.status === 'READY' ? styles.chipReady : l.status === 'FINALIZING' ? styles.chipBusy : ''}`}>
                      {l.status === 'READY' ? t('statusReady') : l.status === 'FINALIZING' ? t('statusFinalizing') : t('statusDraft')}
                    </span>
                    {l.fileId && <span className={styles.saved}><FileCheck2Icon size={13} /> {t('inFiles')}</span>}
                  </span>
                </Link>
                <button type="button" className={styles.del} onClick={() => remove(l.id)} aria-label={t('delete')}><Trash2Icon size={15} /></button>
              </li>
            ))}
          </ul>
        )}
      </section>}
    </div>
  )
}
