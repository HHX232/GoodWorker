'use client'

import { currentCampaign } from '@/shared/lib/activityCampaign'
import { ArrowUpRight, BookOpen, Presentation, Send, X } from 'lucide-react'
import { getProviders, signIn } from 'next-auth/react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'
import styles from './SocialAuth.module.scss'

const providers = ['yandex', 'telegram'] as const
type Provider = typeof providers[number]

export default function SocialAuth({ target, referralCode }: { target: string; referralCode?: string }) {
  const t = useTranslations('auth2.social')
  const [available, setAvailable] = useState<Provider[]>([])
  const [selected, setSelected] = useState<Provider>('yandex')
  const [notice, setNotice] = useState<'emailConflict' | 'roleExpired' | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const error = new URLSearchParams(window.location.search).get('error')
    if (error === 'SocialEmailInUse') setNotice('emailConflict')
    if (error === 'SocialRoleRequired') setNotice('roleExpired')
    let active = true
    getProviders().then(result => {
      if (active && result) setAvailable(providers.filter(id => Boolean(result[id])))
    }).catch(() => {})
    const reset = () => {
      setBusy(false)
      dialog.current?.close()
    }
    window.addEventListener('pageshow', reset)
    return () => {
      active = false
      window.removeEventListener('pageshow', reset)
    }
  }, [])

  async function proceed(role: 'STUDENT' | 'TEACHER') {
    if (busy) return
    setBusy(true)
    setFailed(false)
    const attributes = '; Path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '')
    document.cookie = 'gw-social-campaign=' + encodeURIComponent(currentCampaign()) + '; Max-Age=600' + attributes
    document.cookie = 'gw-social-role=' + role + '; Max-Age=600' + attributes
    document.cookie = 'gw-social-ref=' + encodeURIComponent(referralCode || '') +
      '; Max-Age=' + (referralCode ? '600' : '0') + attributes
    try {
      await signIn(selected, { redirectTo: target })
    } catch {
      setBusy(false)
      setFailed(true)
    }
  }

  const alert = notice && <p role="alert" className={styles.notice}>{t(notice)}</p>
  if (!available.length) return alert
  return (
    <>
      {alert}
      <div className={styles.providers}>
        {available.map(id => (
          <button key={id} type="button" className={styles.provider} onClick={() => {
            setSelected(id)
            setFailed(false)
            dialog.current?.showModal()
          }}>
            <span className={id === 'yandex' ? styles.yandex : styles.telegram} aria-hidden="true">
              {id === 'yandex' ? 'Я' : <Send size={14} />}
            </span>
            {t(id)}
          </button>
        ))}
      </div>
      <p className={styles.divider}>{t('email')}</p>
      <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId}
        onCancel={event => { if (busy) event.preventDefault() }}>
        <button type="button" className={styles.close} disabled={busy} onClick={() => dialog.current?.close()} aria-label={t('close')}><X size={20} /></button>
        <h2 id={titleId}>{t('title')}</h2>
        <p className={styles.destination}>{busy ? t('opening') : t(selected)}</p>
        <div className={styles.roles} aria-busy={busy}>
          {(['student', 'teacher'] as const).map(role => {
            const Icon = role === 'student' ? BookOpen : Presentation
            return <button key={role} type="button" disabled={busy} onClick={() => proceed(role === 'student' ? 'STUDENT' : 'TEACHER')}>
              <span className={styles.icon}><Icon size={28} strokeWidth={1.6} /></span>
              <span>{t(role)}</span>
              <ArrowUpRight className={styles.arrow} size={16} aria-hidden="true" />
            </button>
          })}
        </div>
        {failed && <p role="alert">{t('error')}</p>}
        <p className={styles.legal}>{t.rich('terms', {
          terms: text => <Link href="/terms" target="_blank">{text}</Link>,
          privacy: text => <Link href="/privacy" target="_blank">{text}</Link>
        })}</p>
      </dialog>
    </>
  )
}
