'use client'

import {useEffect, useRef, useState, type ReactNode} from 'react'
import {useLocale, useTranslations} from 'next-intl'
import {CircleCheck, Download, Eye, Plus, ChevronLeft, ChevronRight, Tag, X} from 'lucide-react'
import {useQuery} from '@tanstack/react-query'
import {toast} from 'sonner'
import Link from 'next/link'
import {CreateServiceModal} from '@/widgets/Dashboard/CreateServiceModal/CreateServiceModal'
import {useOfferStatus} from '@/widgets/FirstServiceReminder/useOfferStatus'
import {resumeTutorOffer, takeTutorDraft, type TutorDraft} from '@/shared/lib/tutorDraft'
import {offerCopy} from './offerCopy'
import {OfferCard, type Service} from './OfferCard'
import s from './Offers.module.scss'

export function useOffers(teacherId: string, viewer: string, owner = false) {
  const locale = useLocale()
  return useQuery<Service[]>({
    queryKey: ['profileOffers', teacherId, viewer, locale, owner],
    queryFn: async ({signal}) => {
      const params = new URLSearchParams({teacherId, lang: locale})
      if (owner) params.set('editing', '1')
      const res = await fetch('/api/services?' + params, {signal, cache: 'no-store'})
      if (!res.ok) throw new Error('Offers unavailable')
      const data = await res.json()
      if (!Array.isArray(data.services)) throw new Error('Invalid service list')
      return data.services
    },
    retry: 1
  })
}

type Editor = {service?: Service; import?: boolean; draft?: TutorDraft; promo?: boolean}
type Props = {
  teacherId: string
  name: string
  overview?: boolean
  createOnLoad?: boolean
  onAll: () => void
  children?: ReactNode
}

export function Offers({teacherId, overview, createOnLoad, onAll, children}: Props) {
  const label = offerCopy(useLocale())
  const t = useTranslations('dashboard')
  const offer = useTranslations('tutorOffer')
  const {data: services, isPending, refetch} = useOffers(teacherId, teacherId, true)
  const {refreshOffers} = useOfferStatus()
  const [editor, setEditor] = useState<Editor>()
  const [attempt, retry] = useState(0)
  const [expanded, setExpanded] = useState<Service>()
  const preview = useRef<HTMLDialogElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const [deleting, setDeleting] = useState(false)
  const publicOffers = services?.filter((service) => !service.isPersonal) ?? []
  const visible = overview ? publicOffers : services
  const heading = label(overview ? 'myOffers' : 'offers')
  const first = publicOffers[0]

  function slide(direction: number) {
    const row = track.current
    if (!row || row.children.length < 2) return
    const step = row.children[1].getBoundingClientRect().left - row.children[0].getBoundingClientRect().left
    const max = row.scrollWidth - row.clientWidth
    let left = Math.round(row.scrollLeft / step) * step + step * direction
    if (left > max + 1) left = 0
    if (left < 0) left = max
    row.scrollTo({left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'})
  }

  useEffect(() => {
    if (!createOnLoad) return
    const params = new URLSearchParams(location.search)
    if (params.get('createService') !== '1') return
    const id = params.get('publishOffer')
    function clear() {
      const url = new URL(location.href)
      if (url.searchParams.get('publishOffer') !== id) return
      for (const key of ['createService', 'tutorDraft', 'publishOffer']) url.searchParams.delete(key)
      history.replaceState(null, '', url.pathname + url.search + url.hash)
    }
    if (!id) {
      setEditor({draft: takeTutorDraft(params)})
      clear()
      return
    }
    let disposed = false
    void resumeTutorOffer(id, teacherId)
      .then((created) => {
        if (disposed) return
        clear()
        if (!created) return void toast.error(offer('expired'))
        void refetch()
        void refreshOffers()
        toast.success(offer('published'))
      })
      .catch(() => {
        if (!disposed)
          toast.error(offer('unconfirmed'), {
            duration: Infinity,
            action: {label: offer('retry'), onClick: () => retry((n) => n + 1)}
          })
      })
    return () => {
      disposed = true
    }
  }, [createOnLoad, teacherId, attempt, refetch, refreshOffers, offer])

  async function remove(service: Service) {
    if (deleting || !window.confirm(service.title + '\n' + label('beforeDelete'))) return
    setDeleting(true)
    try {
      const response = await fetch('/api/services/' + encodeURIComponent(service.id), {method: 'DELETE'})
      if (!response.ok) throw Error()
      toast.success(t('deleteSuccess'))
      void refreshOffers()
      await refetch()
    } catch {
      toast.error(t('deleteError'))
    } finally {
      setDeleting(false)
    }
  }

  const create = (
    <button type='button' className={s.primary} onClick={() => setEditor({})}>
      <Plus size={19} />
      {label('add')}
    </button>
  )
  const kufar = (
    <button type='button' className={s.link} onClick={() => setEditor({import: true})}>
      <Download size={18} />
      {label('import')}
    </button>
  )
  const asStudent = (
    <Link className={s.link} href={'/users/' + teacherId + '?profileVariant=B&preview=1'}>
      <Eye size={18} />
      {label('preview')}
    </Link>
  )

  return (
    <section className={s.offers} aria-label={heading}>
      {children}
      {isPending ? (
        <p role='status'>{t('loading')}</p>
      ) : !services ? (
        <div className={s.bar} role='alert'>
          {label('noSave')}
          <button className={s.outlined} onClick={() => void refetch()}>
            {offer('retry')}
          </button>
        </div>
      ) : !first ? (
        <div className={s.intro}>
          <div>
            <h2>{label('start')}</h2>
            <p>{label('intro')}</p>
            <div className={s.bar}>
              {create}
              {kufar}
              {!overview && asStudent}
            </div>
          </div>
          <img src='/profile-b/writing.webp' alt='' />
        </div>
      ) : overview ? (
        <div className={s.bar}>
          <h2>{heading}</h2>
          <span className={s.live}>
            <CircleCheck size={16} />
            {label('open')}
          </span>
          <div className={s.actions}>
            <button type='button' className={s.link} onClick={onAll}>
              {label('all')} ({services.length})<ChevronRight size={17} />
            </button>
            <button className={s.add} aria-label={label('add')} title={label('add')} onClick={() => setEditor({})}>
              <Plus size={19} />
            </button>
            {publicOffers.length > 1 && (
              <div className={publicOffers.length === 2 ? s.pair : s.pager}>
                <button className={s.outlined} aria-label={label('prev')} onClick={() => slide(-1)}>
                  <ChevronLeft size={17} />
                </button>
                <button className={s.outlined} aria-label={label('next')} onClick={() => slide(1)}>
                  <ChevronRight size={17} />
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className={s.bar}>
          {create}
          {kufar}
          {asStudent}
        </div>
      )}
      {!!visible?.length && (
        <div ref={track} className={overview ? s.track : s.grid}>
          {visible.map((service) => (
            <OfferCard
              key={service.id}
              service={service}
              owner
              compact={overview}
              onExpand={
                overview
                  ? () => {
                      setExpanded(service)
                      preview.current?.showModal()
                    }
                  : undefined
              }
              onAction={() => setEditor({service})}
              onDelete={overview ? undefined : () => void remove(service)}
            />
          ))}
        </div>
      )}
      {!overview && first && (
        <div className={s.tip}>
          <Tag size={18} />
          {label('promo')}
          <button className={s.link} onClick={() => setEditor({service: first, promo: true})}>
            {t('createService.promoAdd')}
          </button>
        </div>
      )}
      <dialog ref={preview} className={s.detail} aria-label={expanded?.title} onClose={() => setExpanded(undefined)}>
        <button
          type='button'
          className={s.close}
          aria-label={t('createService.close')}
          onClick={() => preview.current?.close()}
        >
          <X size={20} />
        </button>
        {expanded && (
          <OfferCard
            service={expanded}
            owner
            onAction={() => {
              preview.current?.close()
              setEditor({service: expanded})
            }}
          />
        )}
      </dialog>
      {editor && (
        <CreateServiceModal
          open
          variantB
          teacherId={teacherId}
          editService={editor.service}
          tutorDraft={editor.draft}
          startImport={editor.import}
          startPromo={editor.promo}
          onClose={() => setEditor(undefined)}
          onCreated={() => {
            void refetch()
            void refreshOffers()
            track.current?.scrollTo({left: 0})
          }}
        />
      )}
    </section>
  )
}
