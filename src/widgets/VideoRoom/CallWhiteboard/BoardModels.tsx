import React, {useEffect, useRef, useState} from 'react'
import toolbar from './CallWhiteboard.module.scss'
import {topics, Diagram, type Topic} from './MathTopics'
import {Star, Search, Compass, Table2, X, RotateCcw, Play, Pause, Pencil} from 'lucide-react'
import type {ExcalidrawImperativeAPI, DataURL} from '@excalidraw/excalidraw/types'
import type {ExcalidrawElement, FileId} from '@excalidraw/excalidraw/element/types'
import {sectionModel, rad} from './sectionModel'
import s from './BoardModels.module.scss'
const catalog = {
  solid: ['Сечения тел', 'Призма и пирамида. Двигайте плоскость и следите за площадью.'],
  wave: ['Тригонометрическая окружность и графики', 'Единичная окружность и графики синуса и косинуса.'],
  grid: ['Таблица', 'Пустая сетка или таблица с текстом и заголовками.']
}
type Kind = keyof typeof catalog | Topic
const defaults = {
  a: 0,
  b: 0,
  c: 0,
  d: 0,
  n: 5,
  r: 2,
  h: 3,
  pyramid: false,
  tilt: 55,
  turn: 345,
  offset: 0,
  plane: true,
  angle: 45,
  amp: 1,
  freq: 1,
  phase: 0,
  dy: 0,
  trace: true,
  mode: 'sin + cos',
  cols: 3,
  rows: 4,
  w: 160,
  hCell: 64,
  header: true,
  first: true,
  stripe: false,
  clear: false,
  line: 1,
  color: '#64748b',
  font: 20,
  align: 'start',
  text: false,
  cells: {} as Record<string, string>
}
type Params = typeof defaults
type Model = {kind: Kind; p: Params}
const blue = '#2563eb',
  red = '#dc394d',
  teal = '#008577',
  ink = '#263950'
const fmt = (x: number) => +x.toFixed(3)
function Solid({p}: {p: Params}) {
  const {vertices, faces, edges, cut, plane, area, d, size} = sectionModel(
    p.n,
    p.r,
    p.h,
    p.pyramid,
    p.tilt,
    p.turn,
    p.offset
  )
  const k = 128 / size
  const project = ([x, y, z]: number[]) => [
    320 + k * (0.8 * x + 0.6 * y),
    205 + k * (0.42 * (0.6 * x - 0.8 * y) - 0.9075 * z)
  ]
  const poly = (points: number[][]) => points.map((q) => project(q).join(',')).join(' ')
  return (
    <>
      {faces.map((face, i) => (
        <polygon key={i} points={poly(face)} fill={i % 2 ? '#ccfbf1' : '#e6f8f6'} />
      ))}
      {p.plane && <polygon points={poly(plane)} fill='#2563eb12' stroke={blue} strokeWidth='1.6' />}
      {edges.map(({i, j, visible}, idx) => (
        <polyline
          key={idx}
          points={poly([vertices[i], vertices[j]])}
          stroke={ink}
          opacity={visible ? 1 : 0.48}
          strokeDasharray={visible ? '' : '5 5'}
          strokeWidth={2}
        />
      ))}
      <polygon points={poly(cut)} fill='#fbbf2455' stroke='#b45309' strokeWidth='2.5' />
      {cut.map((q, i) => {
        const [x, y] = project(q)
        return (
          <g key={i} fill='#a34408'>
            <circle cx={x} cy={y} r={4} />
            <text x={x + 7} y={y - 6}>
              {i + 1}
            </text>
          </g>
        )
      })}
      <text x={320} y={409} textAnchor='middle'>
        {cut.length > 2 ? cut.length + '-угольник' : cut.length === 2 ? 'Отрезок' : 'Точка'} · S = {fmt(area)} · d ={' '}
        {fmt(d)}
      </text>
    </>
  )
}
function Wave({p}: {p: Params}) {
  const t = p.angle * rad,
    scale = 120 / Math.max(1, p.amp + Math.abs(p.dy)),
    x = 242 + t * 56,
    y = 204
  const vals = [Math.sin, Math.cos]
  const fx = (i: number, a: number) => p.amp * vals[i](a * p.freq + p.phase * rad) + p.dy
  const theta = t * p.freq + p.phase * rad
  const cx = 118 + 86 * Math.cos(theta),
    cy = y - 86 * Math.sin(theta)
  return (
    <>
      <g fill='none' stroke={ink}>
        <circle cx={118} cy={y} r={86} />
        <path d='M18 204H218 M118 104V304 M232 204H610 M242 64V342' />
      </g>
      {['0', 'π/2', 'π', '3π/2', '2π'].map((l, i) => (
        <text key={l} x={242 + i * Math.PI * 28} y={226} textAnchor='middle'>
          {l}
        </text>
      ))}
      <path d={'M118 204H' + cx + 'V' + cy} stroke={red} strokeDasharray='4 3' fill='none' />
      <line x1={118} y1={y} x2={cx} y2={cy} stroke={teal} strokeWidth={3} />
      <circle cx={cx} cy={cy} r={5} fill={teal} />
      <line x1={x} x2={x} y1={65} y2={340} stroke={teal} strokeDasharray='5 3' />
      {[red, blue].map(
        (c, i) =>
          p.mode.includes(i ? 'cos' : 'sin') && (
            <g key={c} fill={c}>
              {(p.trace ? [2 * Math.PI, t] : [2 * Math.PI]).map((end, j) => (
                <polyline
                  key={j}
                  stroke={c}
                  fill='none'
                  opacity={p.trace && !j ? 0.24 : 1}
                  strokeWidth={2.6}
                  points={Array.from({length: 401}, (_, m) => {
                    const a = (end * m) / 400
                    return [242 + a * 56, y - scale * fx(i, a)].join(',')
                  }).join(' ')}
                />
              ))}
              <circle cx={x} cy={y - scale * fx(i, t)} r={5} />
              <text x={200 + i * 220} y={385}>
                {i ? 'A·cos(θ)' : 'A·sin(θ)'} + D = {fmt(fx(i, t))}
              </text>
            </g>
          )
      )}
      <text x={28} y={385}>
        α = {p.angle}°
      </text>
      <text x={320} y={44} textAnchor='middle'>
        θ = ωα + φ = {fmt(p.angle * p.freq + p.phase)}° · T = {fmt((2 * Math.PI) / p.freq)} рад
      </text>
    </>
  )
}
function Grid({p}: {p: Params}) {
  return (
    <>
      {Array.from({length: p.rows * p.cols}, (_, i) => {
        const row = Math.floor(i / p.cols),
          col = i % p.cols,
          key = row + '-' + col,
          head = (p.header && !row) || (p.first && !col)
        const lines =
          (p.cells[key] || '').match(
            new RegExp('.{1,' + Math.max(1, Math.floor((p.w - 12) / (0.65 * p.font))) + '}', 'gu')
          ) || []
        return (
          <svg key={key} x={col * p.w} y={row * p.hCell} width={p.w} height={p.hCell} overflow='hidden'>
            <rect
              width='100%'
              height='100%'
              fill={head ? '#e2e8f0' : p.stripe && row % 2 ? '#f1f5f9' : p.clear ? 'none' : 'white'}
              stroke={p.color}
              strokeWidth={p.line}
            />
            {p.text &&
              lines.map((l, j) => (
                <text
                  key={j}
                  x={p.align === 'start' ? 6 : p.align === 'end' ? p.w - 6 : p.w / 2}
                  y={
                    Math.max(p.font, (p.hCell - (lines.length - 1) * p.font * 1.17) / 2 + 0.34 * p.font) +
                    j * p.font * 1.17
                  }
                  fontSize={p.font}
                  textAnchor={p.align === 'middle' || p.align === 'end' ? p.align : 'start'}
                >
                  {l}
                </text>
              ))}
          </svg>
        )
      })}
    </>
  )
}
export function BoardModels({
  api,
  selected,
  onOpen
}: {
  onOpen: () => void
  api: ExcalidrawImperativeAPI | null
  selected?: ExcalidrawElement
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const model = selected?.customData?.boardModel as Model | undefined
  const [draft, start] = useState<{model?: Model; id?: string} | null>(null)
  function open(edit = false, table = false) {
    onOpen()
    start(edit ? {model, id: selected?.id} : table ? {model: {kind: 'grid', p: defaults}} : {})
    dialog.current?.showModal()
  }
  return (
    <>
      <button type='button' className={toolbar.formulaButton} aria-label='Математика' onClick={() => open()}>
        <Compass size={20} />
      </button>
      <button type='button' className={toolbar.formulaButton} aria-label='Таблица' onClick={() => open(false, true)}>
        <Table2 size={20} />
      </button>
      {model && !selected?.locked && (
        <button aria-label='Изменить модель' className={toolbar.formulaButton} onClick={() => open(true)}>
          <Pencil size={16} />
        </button>
      )}
      <dialog
        ref={dialog}
        className={s.dialog}
        onClose={() => start(null)}
        onKeyDown={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {draft && api && <Editor api={api} initial={draft.model} id={draft.id} close={() => dialog.current?.close()} />}
      </dialog>
    </>
  )
}

const keys = ['a', 'b', 'c', 'd'] as const
const quick: Kind[] = ['triangle', 'coords', 'graph', 'wave', 'solid', 'angleTool']
const extras = (Object.keys(topics) as Topic[]).filter((k) => !quick.includes(k))
function meta(k: Kind) {
  if (k === 'solid' || k === 'wave' || k === 'grid')
    return {
      name: catalog[k][0],
      summary: catalog[k][1],
      group: k === 'solid' ? 'Геометрия' : 'Тригонометрия',
      fields: []
    }
  return topics[k]
}
function preset(k: Kind) {
  const result = {...defaults}
  meta(k).fields.forEach((f, i) => (result[keys[i]] = f[3]))
  return result
}
function Drawing({kind, p}: {kind: Kind; p: Params}) {
  if (kind === 'wave') return <Wave p={p} />
  if (kind === 'solid') return <Solid p={p} />
  if (kind === 'grid') return <Grid p={p} />
  return <Diagram kind={kind} values={keys.map((key) => p[key])} />
}
const storageKey = 'gw-board-favourites'
function Library({select}: {select: (k: Kind) => void}) {
  const [search, query] = useState(''),
    [group, filter] = useState('')
  const [stars, mark] = useState<Kind[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]')
      if (Array.isArray(saved)) return saved
    } catch {}
    return []
  })
  function toggle(k: Kind) {
    const next = stars.includes(k) ? stars.filter((id) => id !== k) : [...stars, k]
    mark(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {}
  }
  function list(items: Kind[], heading: string) {
    const visible = items.filter((k) => {
      const {name, summary, group: area} = meta(k)
      return (
        (!group || group === area || (group === 'Избранное' && stars.includes(k))) &&
        [name, summary, area].join(' ').toLowerCase().includes(search.trim().toLowerCase())
      )
    })
    if (!visible.length) return null
    return (
      <>
        <h3>{heading}</h3>
        <div className={items === quick ? s.quick : s.more}>
          {visible.map((k) => (
            <div key={k} className={s.card}>
              <button data-topic={k} onClick={() => select(k)}>
                <svg viewBox='0 0 640 430' fill={ink}>
                  <Drawing kind={k} p={preset(k)} />
                </svg>
                <span>
                  <strong>{meta(k).name}</strong>
                  {items !== quick && <small>{meta(k).summary}</small>}
                </span>
              </button>
              <button
                className={s.star}
                aria-pressed={stars.includes(k)}
                aria-label={'Избранное · ' + meta(k).name}
                onClick={() => toggle(k)}
              >
                <Star size={17} fill={stars.includes(k) ? 'currentColor' : 'none'} />
              </button>
            </div>
          ))}
        </div>
      </>
    )
  }
  const first = list(quick, 'Быстрый старт'),
    other = list(extras, 'Другие модели')
  return (
    <div className={s.library}>
      <div className={s.filters}>
        <label>
          <Search size={18} />
          <input type='search' placeholder='Название или тема' value={search} onChange={(e) => query(e.target.value)} />
        </label>
        <select aria-label='Раздел' value={group} onChange={(e) => filter(e.target.value)}>
          <option value=''>Все разделы</option>
          {['Избранное', 'Арифметика', 'Геометрия', 'Алгебра', 'Тригонометрия'].map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
      </div>
      {first}
      {other}
      {!first && !other && (
        <p>
          {group === 'Избранное' && !stars.length
            ? 'Нажмите звезду на карточке, чтобы сохранить модель в этом браузере.'
            : 'Моделей не найдено. Измените запрос или раздел.'}
        </p>
      )}
    </div>
  )
}
function Editor({
  api,
  initial,
  id,
  close
}: {
  api: ExcalidrawImperativeAPI
  initial?: Model
  id?: string
  close: () => void
}) {
  const [kind, choose] = useState(initial?.kind)
  const [p, set] = useState(initial?.p ?? defaults)
  const [run, play] = useState(false),
    [speed, rate] = useState(1),
    [fit, resize] = useState(true)
  const [busy, save] = useState(false),
    [error, fail] = useState(false)
  const svg = useRef<SVGSVGElement>(null)
  useEffect(() => {
    svg.current?.closest('dialog')?.scrollTo(0, 0)
  }, [kind])
  const grid = kind === 'grid',
    solid = kind === 'solid'
  const width = grid ? p.cols * p.w : 640,
    height = grid ? p.rows * p.hCell : 430
  function change(patch: Partial<Params>) {
    set((old) => ({...old, ...patch}))
  }
  useEffect(() => {
    if (!run) return
    const timer = setInterval(
      () =>
        set((old) =>
          solid
            ? {...old, offset: old.offset >= 100 ? -100 : Math.min(100, old.offset + speed)}
            : {...old, angle: (old.angle + 2 * speed) % 360}
        ),
      40
    )
    return () => clearInterval(timer)
  }, [run, speed, solid])
  function field(key: keyof Params, label: string, min: number, max: number, step = 1) {
    const value = Number(p[key])
    function update(x: number) {
      if (Number.isFinite(x)) change({[key]: +Math.max(min, Math.min(max, Math.round(x / step) * step)).toFixed(3)})
    }
    return (
      <div>
        {label}
        <div className={s.range}>
          {!grid && (
            <input
              aria-label={label}
              type='range'
              {...{min, max, step, value}}
              onChange={(e) => update(+e.target.value)}
            />
          )}
          <input
            aria-label={label}
            type='number'
            {...{min, max, step}}
            key={value}
            defaultValue={value}
            onBlur={(e) => {
              update(+e.target.value)
              e.target.value = String(value)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
          />
        </div>
      </div>
    )
  }
  function check(key: keyof Params, label: string) {
    return (
      <label>
        <input type='checkbox' checked={!!p[key]} onChange={() => change({[key]: !p[key]})} />
        {label}
      </label>
    )
  }
  async function commit() {
    if (!svg.current || !kind) return
    save(true)
    play(false)
    fail(false)
    try {
      const img = new Image()
      img.src =
        'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg.current))
      await img.decode()
      const canvas = document.createElement('canvas'),
        ratio = Math.min(2, 4096 / Math.max(width, height))
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
      const {convertToExcalidrawElements, CaptureUpdateAction} = await import('@excalidraw/excalidraw')
      const fileId = crypto.randomUUID() as FileId
      const current = api.getSceneElements(),
        old = current.find((e) => e.id === id)
      if (id && (!old || old.locked)) throw Error()
      const v = api.getAppState(),
        scale = old ? old.width / (grid && initial ? initial.p.cols * initial.p.w : 640) : 1
      const [el] = convertToExcalidrawElements([
        {
          type: 'image',
          fileId,
          width: width * scale,
          height: height * scale,
          x: old?.x ?? (v.width / v.zoom.value - width) / 2 - v.scrollX,
          y: old?.y ?? (v.height / v.zoom.value - height) / 2 - v.scrollY,
          customData: {boardModel: {kind, p}}
        }
      ])
      api.addFiles([{id: fileId, mimeType: 'image/png', dataURL: canvas.toDataURL() as DataURL, created: Date.now()}])
      api.updateScene({
        elements: old
          ? current.map((e) =>
              e === old && e.type === 'image'
                ? {
                    ...e,
                    fileId,
                    customData: {...e.customData, ...el.customData},
                    width: el.width,
                    height: el.height,
                    version: e.version + 1,
                    versionNonce: el.versionNonce,
                    updated: Date.now()
                  }
                : e
            )
          : [...current, el],
        appState: {selectedElementIds: {[id ?? el.id]: true}},
        captureUpdate: CaptureUpdateAction.IMMEDIATELY
      })
      api.setActiveTool({type: 'selection'})
      close()
    } catch {
      fail(true)
      save(false)
    }
  }
  return (
    <>
      <header>
        <strong>{kind ? meta(kind).name : 'Каталог математических моделей'}</strong>
        <button aria-label='Закрыть' onClick={close}>
          <X size={18} />
        </button>
      </header>
      {!kind ? (
        <Library
          select={(k) => {
            set(preset(k))
            choose(k)
          }}
        />
      ) : (
        <>
          <main>
            <section>
              {(solid || kind === 'wave') && (
                <div className={s.row}>
                  <button className={s.primary} onClick={() => play(!run)}>
                    {run ? <Pause size={15} /> : <Play size={15} />}
                    {run ? 'Пауза' : 'Запустить'}
                  </button>
                  <select aria-label='Скорость' value={speed} onChange={(e) => rate(+e.target.value)}>
                    {[0.5, 1, 2, 4].map((x) => (
                      <option key={x} value={x}>
                        {x}×
                      </option>
                    ))}
                  </select>
                  <button
                    title='В начало'
                    onClick={() => {
                      play(false)
                      change(solid ? {offset: -100} : {angle: 0})
                    }}
                  >
                    <RotateCcw size={16} />
                  </button>
                </div>
              )}
              {meta(kind).fields.length ? (
                <>
                  <p>{meta(kind).summary}</p>
                  {meta(kind).fields.map(([name, min, max, , step], i) => (
                    <React.Fragment key={name}>{field(keys[i], name, min, max, step)}</React.Fragment>
                  ))}
                  <button onClick={() => set(preset(kind))}>
                    <RotateCcw size={15} />
                    Сбросить
                  </button>
                </>
              ) : solid ? (
                <>
                  <select aria-label='Тело' value={+p.pyramid} onChange={(e) => change({pyramid: !!+e.target.value})}>
                    <option value='0'>Призма</option>
                    <option value='1'>Пирамида</option>
                  </select>
                  {field('h', 'Высота', 0.5, 10, 0.1)}
                  {field('r', 'Радиус основания', 0.5, 10, 0.1)}
                  {field('n', 'Сторон основания', 3, 12)}
                  {field('tilt', 'Наклон нормали, °', 0, 180)}
                  {field('turn', 'Поворот нормали, °', 0, 360)}
                  {field('offset', 'Положение сечения, %', -100, 100, 0.5)}
                  {check('plane', 'Показать плоскость')}
                </>
              ) : grid ? (
                <>
                  <div className={s.row}>
                    {['Пустая сетка', 'С текстом'].map((l, i) => (
                      <button key={l} aria-pressed={p.text === !!i} onClick={() => change({text: !!i})}>
                        {l}
                      </button>
                    ))}
                  </div>
                  <div className={s.pairs}>
                    {field('cols', 'Столбцы', 1, 20)}
                    {field('rows', 'Строки', 1, 30)}
                    {field('w', 'Ширина ячейки', 40, 300)}
                    {field('hCell', 'Высота ячейки', 24, 180)}
                  </div>
                  {check('header', 'Выделить первую строку')}
                  {check('first', 'Выделить первый столбец')}
                  {check('stripe', 'Чередовать фон строк')}
                  {p.text && (
                    <div className={s.pairs}>
                      {field('font', 'Размер текста', 10, 40)}
                      <select
                        aria-label='Выравнивание'
                        value={p.align}
                        onChange={(e) => change({align: e.target.value})}
                      >
                        <option value='start'>Слева</option>
                        <option value='middle'>По центру</option>
                        <option value='end'>Справа</option>
                      </select>
                    </div>
                  )}
                  <details>
                    <summary>Оформление</summary>
                    {check('clear', 'Прозрачный фон')}
                    {field('line', 'Толщина линий', 0.5, 6, 0.5)}
                    <label>
                      Цвет линий
                      <input type='color' value={p.color} onChange={(e) => change({color: e.target.value})} />
                    </label>
                  </details>
                </>
              ) : (
                <>
                  <select aria-label='Графики' value={p.mode} onChange={(e) => change({mode: e.target.value})}>
                    {['sin + cos', 'sin', 'cos'].map((l) => (
                      <option key={l}>{l}</option>
                    ))}
                  </select>
                  {field('angle', 'Угол α, °', 0, 360)}
                  {check('trace', 'След от 0 до α')}
                  {field('amp', 'Амплитуда A', 0, 4, 0.1)}
                  {field('freq', 'Частота ω', 0.1, 5, 0.1)}
                  {field('phase', 'Фаза φ, °', -180, 180)}
                  {field('dy', 'Сдвиг D', -3, 3, 0.1)}
                </>
              )}
            </section>
            <article>
              {grid && (
                <div className={s.row}>
                  {width} × {height}
                  <button onClick={() => resize(!fit)}>{fit ? '100 %' : 'Вместить'}</button>
                </div>
              )}
              <div className={s.viewport}>
                <div style={{position: 'relative', width, maxWidth: fit ? '100%' : 'none'}}>
                  <svg
                    ref={svg}
                    width={width}
                    height={height}
                    viewBox={'0 0 ' + width + ' ' + height}
                    fontFamily='Arial'
                    fontSize='16'
                    fill={ink}
                  >
                    {grid ? (
                      <Grid p={p} />
                    ) : (
                      <>
                        <rect width='100%' height='100%' fill='white' />
                        <Drawing kind={kind} p={p} />
                      </>
                    )}
                  </svg>
                  {grid && p.text && (
                    <div className={s.cells} style={{gridTemplateColumns: 'repeat(' + p.cols + ',1fr)'}}>
                      {Array.from({length: p.rows * p.cols}, (_, i) => {
                        const key = Math.floor(i / p.cols) + '-' + (i % p.cols)
                        return (
                          <input
                            key={key}
                            aria-label={'Ячейка ' + (i + 1)}
                            value={p.cells[key] ?? ''}
                            maxLength={200}
                            onChange={(e) => change({cells: {...p.cells, [key]: e.target.value}})}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter')
                                (e.currentTarget.parentElement?.children[i + p.cols] as HTMLInputElement)?.focus()
                            }}
                          />
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
              {grid && p.text && (
                <small>Tab — вправо, Enter — вниз. Если текст обрезан, увеличьте высоту ячейки.</small>
              )}
            </article>
          </main>
          <footer>
            {error && <span role='alert'>Не удалось сохранить модель</span>}
            <button
              disabled={busy}
              onClick={() => {
                if (id || initial) close()
                else {
                  play(false)
                  choose(undefined)
                  set(defaults)
                  resize(true)
                }
              }}
            >
              {id || initial ? 'Отмена' : 'К моделям'}
            </button>
            <button disabled={busy} className={s.primary} onClick={commit}>
              {id ? 'Сохранить' : 'Добавить на доску'}
            </button>
          </footer>
        </>
      )}
    </>
  )
}
