'use client'

import {useTranslations} from 'next-intl'
import {authLink} from '@/shared/lib/authReturn'
import {isTutorDraft, type TutorDraft} from '@/shared/lib/tutorDraft'
import {useSession} from 'next-auth/react'
import {useState, type ReactNode} from 'react'

import {createPortal} from 'react-dom'
import {OfferDialog} from './OfferDialog'

type Props = {
  intent: 'lesson' | 'offer'
  className?: string
  children: ReactNode
  draft?: TutorDraft & {categoryId: string}
  disabled?: boolean
}

export function TutorAction({intent, className, children, draft, disabled}: Props) {
  const t = useTranslations('tutorOffer')
  const [open, setOpen] = useState(false)
  const {data, status} = useSession()
  const role = data?.user?.role
  const allowed = status === 'unauthenticated' || (status === 'authenticated' && (role === 'TEACHER' || role === 'ADMIN'))
  const target = intent === 'lesson' ? '/call' : '/teacher-profile?createService=1'
  const href = (path: string) => status === 'unauthenticated' ? authLink('/register', path) + '&role=teacher' : path

  if (!allowed || disabled || (intent === 'offer' && draft !== undefined && !isTutorDraft(draft))) {
    return (
      <a className={className} aria-disabled="true" aria-busy={status === 'loading'}>
        {status === 'authenticated' && !allowed ? t('teacherOnly') : children}
      </a>
    )
  }
  if (intent === 'lesson') return <a className={className} href={href(target)}>{children}</a>

  return (
    <>
      <a className={className} href={href(target)} aria-haspopup="dialog" onClick={event => {
        event.preventDefault()
        setOpen(true)
      }}>
        {children}
      </a>
      {open && createPortal(
        <OfferDialog initial={draft} teacherId={data?.user?.id} guest={status === 'unauthenticated'} onClose={() => setOpen(false)} />,
        document.body
      )}
    </>
  )
}
