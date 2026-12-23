'use client'

import { TutorAction } from '@/_pages/PublickPages/TutorInfo/TutorAction'
import { positionMenu } from '../positionMenu'
import Link from 'next/link'
import { AudioLines, ChevronDown, Cloud, FileCheck2, Plus, Users } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import s from './HomeNavigation.module.scss'

export function HomeNavigation({ needsOffer = false }: { needsOffer?: boolean }) {
  const offer = useTranslations('dashboard.firstServiceReminder')
  const t = useTranslations('LandingPage')
  const ru = useLocale() === 'ru'
  const slot = useRef<HTMLDivElement>(null)
  const nav = useRef<HTMLElement>(null)
  const wasFloating = useRef(false)
  const measure = useRef<HTMLDivElement>(null)
  const [visibleCount, setVisibleCount] = useState(0)
  const [floating, setFloating] = useState(false)
  useEffect(() => {
    const readScroll = () => {
      const row = slot.current?.getBoundingClientRect()
      setFloating(!!row && row.top < 12)
    }
    readScroll()
    window.addEventListener('scroll', readScroll, { passive: true })
    window.addEventListener('resize', readScroll)
    return () => {
      window.removeEventListener('scroll', readScroll)
      window.removeEventListener('resize', readScroll)
    }
  }, [])

  useLayoutEffect(() => {
    const previous = wasFloating.current
    wasFloating.current = floating
    const panel = nav.current
    const row = slot.current?.getBoundingClientRect()
    if (previous === floating || !panel || !row || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const current = panel.getBoundingClientRect()
    const narrow = matchMedia('(max-width: 850px)').matches
    const originalLeft = narrow ? row.left : row.left + (row.width - current.width) / 2
    const fixedLeft = (document.documentElement.clientWidth - current.width) / 2
    const deltaX = (floating ? originalLeft : fixedLeft) - current.left
    // A scrollbar jump may skip the docking point by a whole screen.
    const deltaY = Math.max(-28, Math.min(28, (floating ? row.top : 16) - current.top))
    const motion = panel.animate(
      [{ translate: `${deltaX}px ${deltaY}px` }, { translate: '0px 0px' }],
      { duration: 280, easing: 'cubic-bezier(.22, 1, .36, 1)' },
    )
    return () => motion.cancel()
  }, [floating])

  const more = useRef<HTMLDetailsElement>(null)
  useLayoutEffect(() => {
    const details = more.current
    const trigger = details?.querySelector('summary')
    const menu = details?.querySelector('div')
    if (!details || !trigger || !menu) return
    let cleanup: (() => void) | undefined
    function update() {
      cleanup?.()
      if (details?.open && trigger && menu) cleanup = positionMenu(trigger, menu)
    }
    details.addEventListener('toggle', update)
    return () => {
      cleanup?.()
      details.removeEventListener('toggle', update)
    }
  }, [])

  const tools = [
    ...(needsOffer ? [['/teacher-profile?createService=1', offer('createOffer'), Plus] as const] : []),
    ['/teachers', ru ? 'Репетиторы' : t('sub_teachers'), Users],
    ['/lecture', ru ? 'Автоконспект лекции' : t('btn_lecture_notes'), AudioLines],
    ['/files', ru ? 'Облачный диск' : t('sub_more_storage'), Cloud],
    ['/info-pdf-to-test', t('sub_pdf_from') + ' → ' + t('sub_pdf_to'), FileCheck2],
  ] as const
  const renderTool = ([href, label, Icon]: typeof tools[number]) => {
    const content = <><Icon size={16} aria-hidden />{label}</>
    return href === '/teacher-profile?createService=1'
      ? <TutorAction key={href} intent="offer">{content}</TutorAction>
      : <Link key={href} href={href} prefetch={false}>{content}</Link>
  }
  useLayoutEffect(() => {
    const available = slot.current
    const widths = measure.current
    const summary = more.current?.querySelector('summary')
    if (!available || !widths || !summary) return
    const fit = () => {
      const gap = Number.parseFloat(getComputedStyle(widths).columnGap)
      let used = summary.getBoundingClientRect().width
      let count = 0
      for (const link of widths.children) {
        used += link.getBoundingClientRect().width + gap
        if (used > available.clientWidth) break
        count++
      }
      setVisibleCount(count)
    }
    const observer = new ResizeObserver(fit)
    for (const element of [available, widths, summary]) observer.observe(element)
    fit()
    return () => observer.disconnect()
  }, [])

  return <div className={s.slot} ref={slot}>
    <div className={s.measure} aria-hidden>
      <div className={`${s.nav} ${s.tools}`} ref={measure}>
      {tools.map(([href, label, Icon]) => <span className={s.measureLink} key={href}><Icon size={16} />{label}</span>)}
      </div>
    </div>
    <nav ref={nav} className={s.nav} data-home-nav data-style="clear" data-floating={floating}  aria-label={ru ? 'Разделы GoodWorker' : 'GoodWorker navigation'}>
      <div className={s.tools}>
        {tools.slice(0, visibleCount).map(renderTool)}
      </div>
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
          {tools.slice(visibleCount).map(renderTool)}
          {([
            ['/info-teachers', 'sub_more_tutors'],
            ['/feedback', 'sub_support'], ['/posts', 'sub_posts'], ['/workflows-list', 'sub_courses'], ['/vip', 'sub_vip'],
            ['/info-storage', 'sub_more_storage'], ['/lecture', 'sub_more_lecture'], ['/info-chess', 'sub_more_chess'],
          ] as const).map(([href, label]) => <Link key={href} href={href} prefetch={false}>{t(label)}</Link>)}
        </div>
      </details>
    </nav>
  </div>
}
