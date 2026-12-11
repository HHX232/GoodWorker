'use client'

import Link from 'next/link'
import { AudioLines, ChevronDown, Cloud, FileCheck2, Users } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useRef } from 'react'
import s from './HomeNavigation.module.scss'

export function HomeNavigation() {
  const t = useTranslations('LandingPage')
  const ru = useLocale() === 'ru'
  const more = useRef<HTMLDetailsElement>(null)
  const tools = [
    ['/teachers', ru ? 'Репетиторы' : t('sub_teachers'), Users],
    ['/lecture', ru ? 'Автоконспект лекции' : t('sub_lecture'), AudioLines],
    ['/info-pdf-to-test', t('sub_pdf_from') + ' → ' + t('sub_pdf_to'), FileCheck2],
    ['/files', ru ? 'Облачный диск' : t('sub_more_storage'), Cloud],
  ] as const
  return <div className={s.slot}>
    <nav className={s.nav} data-home-nav aria-label={ru ? 'Разделы GoodWorker' : 'GoodWorker navigation'}>
      <div className={s.tools}>
        {tools.map(([href, label, Icon]) => <Link key={href} href={href} prefetch={false}><Icon size={16} aria-hidden />{label}</Link>)}
      </div>
      <Link href="/feedback" prefetch={false}>{t('sub_support')}</Link>
      <details ref={more} className={s.more} onBlur={e => {
        if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false
      }} onKeyDown={e => {
        if (e.key === 'Escape' && more.current?.open) {
          more.current.open = false
          more.current.querySelector('summary')?.focus()
        }
      }}>
        <summary>{t('sub_more')}<ChevronDown size={14} aria-hidden /></summary>
        <div className={s.menu}>
          {([
            ['/posts', 'sub_posts'], ['/workflows-list', 'sub_courses'], ['/vip', 'sub_vip'],
            ['/info-storage', 'sub_more_storage'], ['/info-lecture', 'sub_more_lecture'], ['/info-chess', 'sub_more_chess'],
          ] as const).map(([href, label]) => <Link key={href} href={href} prefetch={false}>{t(label)}</Link>)}
        </div>
      </details>
    </nav>
  </div>
}
