'use client'

import {useEffect} from 'react'
import {useSession} from 'next-auth/react'
import {usePathname, useRouter} from 'next/navigation'
import {useTranslations} from 'next-intl'
import {ArrowRight, X} from 'lucide-react'
import {toast} from 'sonner'
import {localDateKey} from '@/shared/lib/today/todayModel'
import {todayFont} from '@/shared/lib/today/todayFont'
import {usePalette} from '@/shared/lib/today/todayPalette'
import {isTodayPath, shouldShowDailyToast} from './dailyToastRule'
import styles from './DailyTodoToast.module.scss'

const TOAST_ID = 'gw-daily-todo'

/** Раз в день показывает тост «Просмотреть список дел на сегодня» (sonner, справа сверху). Без пропов. */
export function DailyTodoTrigger() {
  const {data: session} = useSession()
  const pathname = usePathname()
  const router = useRouter()
  const t = useTranslations('today.toast')
  const userId = session?.user?.id
  const role = session?.user?.role

  useEffect(() => {
    if (isTodayPath(pathname)) toast.dismiss(TOAST_ID) // пришли на /today любым путём — тост больше не нужен
    if (!userId) return
    const key = `gw-today-toast:${userId}`
    const today = localDateKey(new Date())
    try {
      if (!shouldShowDailyToast({role, pathname, stored: localStorage.getItem(key), today})) return
    } catch {
      return // без localStorage не показываем вовсе — иначе тост на каждой странице
    }
    // День засчитывается только когда карточка реально отрисовалась (onShown). Если <Toaster> ещё не
    // подписался и sonner потерял вызов — ключ не записан, показ повторится на следующей странице.
    toast.custom(
      (id) => (
        <DailyTodoToast
          title={t('title')}
          subtitle={t('subtitle')}
          openLabel={t('open')}
          closeLabel={t('close')}
          onShown={() => {
            try {
              localStorage.setItem(key, today)
            } catch {
              // запись не удалась — завтрашний показ не пострадает, сегодня тост может повториться
            }
          }}
          onOpen={() => {
            toast.dismiss(id)
            router.push('/today')
          }}
          onClose={() => toast.dismiss(id)}
        />
      ),
      {id: TOAST_ID, duration: 15000}
    )
  }, [userId, role, pathname, router, t])

  return null
}

type ToastProps = {title: string; subtitle: string; openLabel: string; closeLabel: string; onShown: () => void; onOpen: () => void; onClose: () => void}

function DailyTodoToast({title, subtitle, openLabel, closeLabel, onShown, onOpen, onClose}: ToastProps) {
  useEffect(onShown, [onShown])
  const palette = usePalette() // dev-палитра страницы /today; на проде всегда yellow

  return (
    // клик по карточке открывает /today, но не когда пользователь выделяет текст; с клавиатуры — кнопка «Открыть»
    <div
      className={`${styles.toast} ${todayFont.variable}`}
      data-palette={palette}
      role='group'
      aria-label={title}
      onClick={() => {
        if (!window.getSelection()?.toString()) onOpen()
      }}
    >
      <button
        type='button'
        className={styles.close}
        aria-label={closeLabel}
        onClick={(e) => {
          e.stopPropagation()
          onClose()
        }}
      >
        <X size={16} strokeWidth={2} aria-hidden />
      </button>
      <div className={styles.art}>
        <ChecklistArt />
      </div>
      <div className={styles.body}>
        <p className={styles.title}>{title}</p>
        <p className={styles.sub}>{subtitle}</p>
        <button
          type='button'
          className={styles.open}
          onClick={(e) => {
            e.stopPropagation()
            onOpen()
          }}
        >
          {openLabel}
          <ArrowRight size={16} strokeWidth={2.2} aria-hidden />
        </button>
      </div>
    </div>
  )
}

function ChecklistArt() {
  return (
    <svg className={styles.svg} viewBox='0 0 64 64' aria-hidden>
      <rect className={styles.sheet} x='11' y='10' width='36' height='46' rx='7' />
      <rect className={styles.clip} x='21' y='6' width='16' height='9' rx='3' />
      <rect className={styles.boxDone} x='17' y='22' width='9' height='9' rx='2.5' />
      <path className={styles.tick} d='M19.4 26.6l2.1 2.1 3.4-4.2' />
      <path className={styles.line} d='M30 26.5h11' />
      <rect className={styles.box} x='17' y='36' width='9' height='9' rx='2.5' />
      <path className={styles.line} d='M30 40.5h6' />
      <circle className={styles.clock} cx='47' cy='46' r='10.5' />
      <path className={styles.hands} d='M47 40.5V46l3.6 2.4' />
    </svg>
  )
}
