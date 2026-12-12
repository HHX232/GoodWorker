'use client'

import Link from 'next/link'
import { AudioLines, ChevronDown, Cloud, FileCheck2, Users } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import s from './HomeNavigation.module.scss'

const styles = [['outline', 'Обводка'], ['color', 'Цветные'], ['morph', 'Подчёркнутые → цветные'], ['clear', 'Обводка → цветные']] as const
const palettes = [['garden', 'Мята и сирень'], ['sorbet', 'Персик и роза'], ['sky', 'Голубой и индиго']] as const
const radii = [['soft', '6'], ['round', '12'], ['pill', 'Капсула']] as const

export function HomeNavigation() {
  const t = useTranslations('LandingPage')
  const ru = useLocale() === 'ru'
  const slot = useRef<HTMLDivElement>(null)
  const nav = useRef<HTMLElement>(null)
  const wasFloating = useRef(false)
  const measure = useRef<HTMLDivElement>(null)
  const [visibleCount, setVisibleCount] = useState(0)
  const [style, setStyle] = useState<(typeof styles)[number][0]>('clear')
  const [palette, setPalette] = useState<(typeof palettes)[number][0]>('garden')
  const [radius, setRadius] = useState<(typeof radii)[number][0]>('pill')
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
  const tools = [
    ['/teachers', ru ? 'Репетиторы' : t('sub_teachers'), Users],
    ['/lecture', ru ? 'Автоконспект лекции' : t('sub_lecture'), AudioLines],
    ['/files', ru ? 'Облачный диск' : t('sub_more_storage'), Cloud],
    ['/info-pdf-to-test', t('sub_pdf_from') + ' → ' + t('sub_pdf_to'), FileCheck2],
  ] as const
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
    <nav ref={nav} className={s.nav} data-home-nav data-style={style} data-floating={floating} data-palette={palette} data-radius={radius} aria-label={ru ? 'Разделы GoodWorker' : 'GoodWorker navigation'}>
      <div className={s.tools}>
        {tools.slice(0, visibleCount).map(([href, label, Icon]) => <Link key={href} href={href} prefetch={false}><Icon size={16} aria-hidden />{label}</Link>)}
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
          {tools.slice(visibleCount).map(([href, label, Icon]) => <Link key={href} href={href} prefetch={false}><Icon size={16} aria-hidden />{label}</Link>)}
          {([
            ['/feedback', 'sub_support'], ['/posts', 'sub_posts'], ['/workflows-list', 'sub_courses'], ['/vip', 'sub_vip'],
            ['/info-call', 'callLabel'], ['/info-storage', 'sub_more_storage'], ['/info-lecture', 'sub_more_lecture'], ['/info-chess', 'sub_more_chess'],
          ] as const).map(([href, label]) => <Link key={href} href={href} prefetch={false}>{t(label)}</Link>)}
        </div>
      </details>
    </nav>
    {process.env.NODE_ENV === 'development' && (
      <details className={s.preview}>
        <summary>Варианты шапки</summary>
        <div className={s.previewPanel}>
          <div role="group" aria-label="Стиль ссылок">
            {styles.map(([id, label]) => <button key={id} type="button" aria-pressed={style === id} onClick={() => setStyle(id)}>{label}</button>)}
          </div>
          <div role="group" aria-label="Палитра">
            {palettes.map(([id, label]) => <button key={id} type="button" aria-pressed={palette === id} onClick={() => setPalette(id)}>{label}</button>)}
          </div>
          <div role="group" aria-label="Скругление">
            {radii.map(([id, label]) => <button key={id} type="button" aria-pressed={radius === id} onClick={() => setRadius(id)}>{label}</button>)}
          </div>
        </div>
      </details>
    )}
  </div>
}
