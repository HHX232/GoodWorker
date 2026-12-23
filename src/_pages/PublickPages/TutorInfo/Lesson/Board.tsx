import {ChevronLeft, ChevronRight, Hand, Highlighter, Pencil, RotateCcw, Undo2} from 'lucide-react'
import {useEffect, useRef, useState, type PointerEvent, type ReactNode} from 'react'
import s from './Lesson.module.scss'

const colors = [
  {name: 'Синий', value: '#0879ff'},
  {name: 'Жёлтый', value: '#ffb816'},
  {name: 'Фиолетовый', value: '#7f49fb'},
  {name: 'Красный', value: '#fc485b'},
  {name: 'Зелёный', value: '#18b686'},
  {name: 'Чернильный', value: '#292c38'}
]
const pens = [
  {name: 'Прокрутка', Icon: Hand},
  {name: 'Карандаш', Icon: Pencil},
  {name: 'Маркер', Icon: Highlighter}
]
type Stroke = {color: string; marker: boolean; path: string}

function point(event: PointerEvent<SVGSVGElement>) {
  const box = event.currentTarget.getBoundingClientRect()
  const x = ((event.clientX - box.left) * 1660) / box.width
  const y = ((event.clientY - box.top) * 620) / box.height
  return x.toFixed(1) + ' ' + y.toFixed(1)
}

export function Board({children}: {children: ReactNode}) {
  const scroller = useRef<HTMLDivElement>(null)
  const [lines, setLines] = useState<Stroke[]>([])
  const [color, setColor] = useState(colors[0].value)
  const [pen, setPen] = useState('Карандаш')

  useEffect(() => {
    if (window.matchMedia?.('(pointer: coarse)').matches) setPen('Прокрутка')
  }, [])

  function scroll(direction: number) {
    const view = scroller.current
    if (view) view.scrollBy({left: direction * Math.min(view.clientWidth, view.scrollWidth / 4)})
  }

  function start(event: PointerEvent<SVGSVGElement>) {
    if (pen === 'Прокрутка' || !event.isPrimary || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const path = 'M' + point(event) + 'l0 0'
    setLines((all) => [...all, {path, color, marker: pen === 'Маркер'}])
  }

  function draw(event: PointerEvent<SVGSVGElement>) {
    if (pen === 'Прокрутка' || !event.isPrimary || !event.currentTarget.hasPointerCapture(event.pointerId)) return
    const next = point(event)
    setLines((all) => {
      const current = all.at(-1)
      if (!current) return all
      return [...all.slice(0, -1), {...current, path: current.path + 'L' + next}]
    })
  }

  return (
    <div className={s.canvas}>
      <div className={s.tools} role='group' aria-label='Инструменты доски'>
        {pens.map(({name, Icon}) => (
          <button key={name} title={name} aria-label={name} aria-pressed={name === pen} onClick={() => setPen(name)}>
            <Icon size={20} aria-hidden />
          </button>
        ))}
        <i />
        {colors.map(({name, value}) => (
          <button
            className={s.swatch}
            key={name}
            title={name}
            aria-label={name}
            aria-pressed={value === color}
            onClick={() => setColor(value)}
          >
            <span style={{background: value}} />
          </button>
        ))}
        <i />
        <button
          title='Отменить'
          aria-label='Отменить'
          disabled={!lines.length}
          onClick={() => setLines(lines.slice(0, -1))}
        >
          <Undo2 size={21} aria-hidden />
        </button>
        <button
          title='Сбросить рисунок'
          aria-label='Сбросить рисунок'
          disabled={!lines.length}
          onClick={() => setLines([])}
        >
          <RotateCcw size={19} aria-hidden />
        </button>
      </div>
      <div className={s.pager}>
        <button aria-label="Предыдущие примеры" onClick={() => scroll(-1)}><ChevronLeft aria-hidden /></button>
        Листайте примеры
        <button aria-label="Следующие примеры" onClick={() => scroll(1)}><ChevronRight aria-hidden /></button>
      </div>
      <div className={s.scroller} ref={scroller}>
        <div className={s.stage}>
          {children}
      <svg
        className={s.sheet}
        data-pan={pen === 'Прокрутка'}
        viewBox='0 0 1660 620'
        role='img'
        aria-label='Поле для рисования'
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
