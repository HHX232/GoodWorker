import {useTranslations} from 'next-intl'
import {ChevronLeft, ChevronRight, Hand, Highlighter, Pencil, RotateCcw, Undo2} from 'lucide-react'
import {useEffect, useRef, useState, type PointerEvent, type ReactNode} from 'react'
import s from './Lesson.module.scss'

const colors = [
  {name: 'blue', value: '#0879ff'},
  {name: 'yellow', value: '#ffb816'},
  {name: 'purple', value: '#7f49fb'},
  {name: 'red', value: '#fc485b'},
  {name: 'green', value: '#18b686'},
  {name: 'ink', value: '#292c38'}
]
const pens = [
  {name: 'pan', Icon: Hand},
  {name: 'pencil', Icon: Pencil},
  {name: 'marker', Icon: Highlighter}
]
type Stroke = {color: string; marker: boolean; path: string}

function point(event: PointerEvent<SVGSVGElement>) {
  const box = event.currentTarget.getBoundingClientRect()
  const x = ((event.clientX - box.left) * 1660) / box.width
  const y = ((event.clientY - box.top) * 620) / box.height
  return x.toFixed(1) + ' ' + y.toFixed(1)
}

export function Board({children}: {children: ReactNode}) {
  const t = useTranslations('tutorLesson')
  const scroller = useRef<HTMLDivElement>(null)
  const [lines, setLines] = useState<Stroke[]>([])
  const [color, setColor] = useState(colors[0].value)
  const [pen, setPen] = useState('pencil')

  useEffect(() => {
    if (window.matchMedia?.('(pointer: coarse)').matches) setPen('pan')
  }, [])

  function scroll(direction: number) {
    const view = scroller.current
    if (view) view.scrollBy({left: direction * Math.min(view.clientWidth, view.scrollWidth / 4)})
  }

  function start(event: PointerEvent<SVGSVGElement>) {
    if (pen === 'pan' || !event.isPrimary || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const path = 'M' + point(event) + 'l0 0'
    setLines((all) => [...all, {path, color, marker: pen === 'marker'}])
  }

  function draw(event: PointerEvent<SVGSVGElement>) {
    if (pen === 'pan' || !event.isPrimary || !event.currentTarget.hasPointerCapture(event.pointerId)) return
    const next = point(event)
    setLines((all) => {
      const current = all.at(-1)
      if (!current) return all
      return [...all.slice(0, -1), {...current, path: current.path + 'L' + next}]
    })
  }

  return (
    <div className={s.canvas}>
      <div className={s.tools} role='group' aria-label={t('toolbar')}>
        {pens.map(({name, Icon}) => (
          <button key={name} title={t(name)} aria-label={t(name)} aria-pressed={name === pen} onClick={() => setPen(name)}>
            <Icon size={20} aria-hidden />
          </button>
        ))}
        <i />
        {colors.map(({name, value}) => (
          <button
            className={s.swatch}
            key={name}
            title={t(name)}
            aria-label={t(name)}
            aria-pressed={value === color}
            onClick={() => setColor(value)}
          >
            <span style={{background: value}} />
          </button>
        ))}
        <i />
        <button
          title={t('undo')}
          aria-label={t('undo')}
          disabled={!lines.length}
          onClick={() => setLines(lines.slice(0, -1))}
        >
          <Undo2 size={21} aria-hidden />
        </button>
        <button
          title={t('clear')}
          aria-label={t('clear')}
          disabled={!lines.length}
          onClick={() => setLines([])}
        >
          <RotateCcw size={19} aria-hidden />
        </button>
      </div>
      <div className={s.pager}>
        <button aria-label={t('prev')} onClick={() => scroll(-1)}><ChevronLeft aria-hidden /></button>
        {t('browse')}
        <button aria-label={t('next')} onClick={() => scroll(1)}><ChevronRight aria-hidden /></button>
      </div>
      <div className={s.scroller} ref={scroller}>
        <div className={s.stage}>
          {children}
      <svg
        className={s.sheet}
        data-pan={pen === 'pan'}
        viewBox='0 0 1660 620'
        role='img'
        aria-label={t('canvas')}
        onPointerDown={start}
        onPointerMove={draw}
      >
        <g fill='none' strokeLinecap='round' strokeLinejoin='round'>
          {lines.map(({path, marker, color}, i) => (
            <path key={i} d={path} stroke={color} opacity={marker ? 0.38 : 1} strokeWidth={marker ? 19 : 4} />
          ))}
        </g>
      </svg>
        </div>
      </div>
    </div>
  )
}
