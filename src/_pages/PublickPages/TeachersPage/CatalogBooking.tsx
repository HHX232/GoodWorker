import {useSession} from 'next-auth/react'
import {useLocale, useTranslations} from 'next-intl'
import {useRouter} from 'next/navigation'
import {useRef, useState, type ComponentProps} from 'react'
import {toast} from 'sonner'
import {BookServiceModal} from '@/widgets/Dashboard/BookServiceModal/BookServiceModal'
import {formatPrice} from '@/shared/utils/currencyConverter'
import type {ITeacherListItem} from '@/features/services/TeacherService.service'
import styles from './TeachersPage.module.scss'

type Service = NonNullable<ComponentProps<typeof BookServiceModal>['service']> & {isPersonal?: boolean; targetStudentId?: string | null}

export function useCatalogBooking(maxPrice: number) {
  const {data, status} = useSession()
  const router = useRouter()
  const locale = useLocale()
  const t = useTranslations('TeacherCard')
  const dashboard = useTranslations('dashboard')
  const chat = useTranslations('chat')
  const [service, setService] = useState<Service | null>(null)
  const [options, setOptions] = useState<Service[]>([])
  const [busy, setBusy] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)

  async function start(teacher: ITeacherListItem) {
    if (busy || status === 'loading') return
    if (!data?.user) {
      const target = location.pathname + location.search + '#teacher-' + teacher.id
      router.push('/login?callbackUrl=' + encodeURIComponent(target))
      return
    }
    if (data.user.role !== 'STUDENT') {
      toast.error(dashboard('teachersCannotBook'))
      return
    }
    setBusy(true)
    try {
      if (teacher.minPrice === null) {
        const res = await fetch('/api/chat/conversations', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({otherId: teacher.id})
        })
        if (!res.ok) throw new Error()
        const {conversation} = await res.json()
        router.push('/chats?conversationId=' + encodeURIComponent(conversation.id))
        return
      }
      const res = await fetch('/api/services?teacherId=' + teacher.id + '&lang=' + locale)
      if (!res.ok) throw new Error()
      const {services}: {services: Service[]} = await res.json()
      const available = services.filter(item => (!item.isPersonal || !item.targetStudentId) &&
        (!maxPrice || (item.currency === 'BYN' && item.price <= maxPrice)))
      if (!available.length) throw new Error()
      if (available.length === 1) setService(available[0])
      else {
        setOptions(available)
        dialog.current?.showModal()
      }
    } catch {
      toast.error(teacher.minPrice === null ? chat('contactFailed') : t('servicesFailed'))
    } finally {
      setBusy(false)
    }
  }

  const modal = (
    <>
      <dialog ref={dialog} className={styles.servicePicker} aria-label={t('chooseService')}>
        <strong>{t('chooseService')}</strong>
        {options.map((item) => (
          <button
            key={item.id}
            onClick={() => {
              dialog.current?.close()
              setService(item)
            }}
          >
            <span>
              {item.title} · {t('minutes', {n: item.duration})}
            </span>
            <b>{item.price === 0 ? t('freeLesson') : formatPrice(item.price, item.currency ?? 'BYN')}</b>
          </button>
        ))}
        <button onClick={() => dialog.current?.close()}>{t('cancel')}</button>
      </dialog>
      {service && <BookServiceModal open trial={service.price === 0} service={service} onClose={() => setService(null)} />}
    </>
  )
  return {start, modal, busy: busy || status === 'loading'}
}
