import {useTranslations} from 'next-intl'
import React, {useEffect, useRef, useState} from 'react'
import toolbar from './CallWhiteboard.module.scss'
import {topics, Diagram, type Topic} from './MathTopics'
import {Move, Star, Search, Compass, Table2, X, RotateCcw, Play, Pause, Pencil} from 'lucide-react'
import type {ExcalidrawImperativeAPI, DataURL} from '@excalidraw/excalidraw/types'
import type {ExcalidrawElement, FileId} from '@excalidraw/excalidraw/element/types'
import {geometry, bodies, sectionDefaults, rad, type Body} from './sectionModel'
import {Solid, SectionTools, type Mode} from './SectionView'
import type {ViewTransform} from './ShapeInteractionLayer'
import {createPortal} from 'react-dom'
import s from './BoardModels.module.scss'
const catalog = {
  solid: ['Сечения тел', 'Призма, пирамида, шар, конус и другие тела. Построение плоскости по трём точкам.'],
  wave: ['Тригонометрическая окружность и графики', 'Единичная окружность и графики синуса и косинуса.'],
  grid: ['Таблица', 'Пустая сетка или таблица с текстом и заголовками.']
}
type Kind = keyof typeof catalog | Topic
const defaults = {
  ...sectionDefaults,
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
  collapsed,
  view,
  api,
  selected,
  onOpen
}: {
  collapsed: boolean
  view?: ViewTransform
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
  const t = useTranslations('whiteboard.toolbar')
  return (
    <>
      {!collapsed && (
        <>
          {' '}
          <button type='button' className={toolbar.formulaButton} aria-label='Математика' onClick={() => open()}>
            <Compass size={20} /><span>{t('models')}</span>
          </button>
          <button
            type='button'
            className={toolbar.formulaButton}
            aria-label='Таблица'
            onClick={() => open(false, true)}
          >
            <Table2 size={20} /><span>{t('tableTool')}</span>
          </button>
          {model && !selected?.locked && (
            <button aria-label='Изменить модель' className={toolbar.formulaButton} onClick={() => open(true)}>
              <Pencil size={16} /><span>{t('editModel')}</span>
            </button>
          )}
        </>
      )}
      {api &&
        !draft &&
        view &&
        selected?.type === 'image' &&
        !selected.locked &&
        model &&
        dialog.current?.closest('.' + toolbar.canvas) &&
        createPortal(
          <Editor
            key={selected.id}
            initial={model}
            id={selected.id}
            api={api}
            close={() => {}}
            live={{
              view,
              selected,
              edit: (current) => {
                onOpen()
                start({id: selected.id, model: current})
                dialog.current?.showModal()
              }
            }}
          />,
          dialog.current.closest('.' + toolbar.canvas)!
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

function MoveModel({api, id, zoom}: {api: ExcalidrawImperativeAPI; id: string; zoom: number}) {
  const drag = useRef<{x: number; y: number; layer: HTMLElement} | null>(null)
  return (
    <button
      aria-label='Переместить модель'
      style={{touchAction: 'none', cursor: 'move'}}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = {x: e.clientX, y: e.clientY, layer: e.currentTarget.closest('.' + s.live)!}
      }}
      onPointerMove={(e) => {
        const start = drag.current
        if (!start || !e.isPrimary) return
        start.layer.style.translate = e.clientX - start.x + 'px ' + (e.clientY - start.y) + 'px'
      }}
      onPointerCancel={() => {
        if (drag.current) drag.current.layer.style.translate = ''
        drag.current = null
      }}
      onPointerUp={async (e) => {
        const start = drag.current
        if (!start || !e.isPrimary) return
        drag.current = null
        const dx = (e.clientX - start.x) / zoom,
          dy = (e.clientY - start.y) / zoom
        const {CaptureUpdateAction} = await import('@excalidraw/excalidraw')
        start.layer.style.translate = ''
        if (dx || dy)
          api.updateScene({
            elements: api
              .getSceneElements()
              .map((el) =>
                el.id === id && !el.locked
                  ? {
                      ...el,
                      x: el.x + dx,
                      y: el.y + dy,
                      version: el.version + 1,
                      versionNonce: Math.floor(Math.random() * 2147483647),
                      updated: Date.now()
                    }
                  : el
              ),
            captureUpdate: CaptureUpdateAction.IMMEDIATELY
          })
      }}
    >
      <Move size={14} />
    </button>
  )
}
function Measurements({p}: {p: Params}) {
  const {area, perimeter, type, round, cut} = geometry(p)
  return (
    <span>
      {type} · S {round ? '≈' : '='} {fmt(area)}{' '}
      {cut.length > 2 && ' · P ' + (round ? '≈' : '=') + ' ' + fmt(perimeter)}
    </span>
  )
}
function Editor({
  live,
  api,
  initial,
  id,
  close
}: {
  api: ExcalidrawImperativeAPI
  live?: {view: ViewTransform; selected: ExcalidrawElement; edit: (current: Model) => void}
  initial?: Model
  id?: string
  close: () => void
}) {
  const [kind, choose] = useState(initial?.kind)
  const [p, set] = useState<Params>(() => ({
    ...defaults,
    ...initial?.p,
    body: initial?.p.body ?? (initial?.p.pyramid ? 'pyramid' : 'prism')
  }))
  const [mode, setMode] = useState<Mode>('rotate')
  const [message, notify] = useState('')
  const [details, show] = useState(false)
  const [pending, flush] = useState(false)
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
    if (solid && ['r', 'n', 'h', 'depth', 'topRatio', 'body'].some((key) => key in patch)) {
      patch = {...patch, strokes: [], anchors: []}
      notify('')
    }
    if (solid && !patch.anchors && ['offset', 'tilt', 'turn'].some((key) => key in patch))
      patch = {...patch, anchors: []}

    set((old) => ({...old, ...patch}))
  }
  useEffect(() => {
    if (!run) return
    if (solid) change({anchors: []})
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
    const value = +Number(p[key]).toFixed(3)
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
              style={{'--progress': (100 * (value - min)) / (max - min) + '%'} as React.CSSProperties}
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
              if (+e.target.value !== value) update(+e.target.value)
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
  const revision = useRef(0)
  const dirty = useRef(false)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const latest = useRef<() => void>(() => {})
  const graphDrag = useRef('')
  useEffect(() => () => clearTimeout(saveTimer.current), [])
  useEffect(() => {
    if (live && initial && !dirty.current && !busy)
      set({...defaults, ...initial.p, body: initial.p.body ?? (initial.p.pyramid ? 'pyramid' : 'prism')})
  }, [initial])
  function persistCells() {
    clearTimeout(saveTimer.current)
    if (dirty.current) {
      dirty.current = false
      void commit()
    }
  }
  latest.current = persistCells
  async function commit() {
    if (!svg.current || !kind) return
    const turn = ++revision.current
    save(true)
    play(false)
    fail(false)
    try {
      const snapshot = svg.current.cloneNode(true) as SVGSVGElement
      snapshot.querySelectorAll('[data-orbit],[data-graph]').forEach((node) => node.remove())
      snapshot.removeAttribute('style')
      const img = new Image()
      img.src =
        'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(snapshot))
      await img.decode()
      const canvas = document.createElement('canvas'),
        ratio = Math.min(2, 4096 / Math.max(width, height))
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
      const {convertToExcalidrawElements, CaptureUpdateAction} = await import('@excalidraw/excalidraw')
      if (turn !== revision.current) return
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
                    width: live ? e.width : el.width,
                    height: live ? e.height : el.height,
                    version: e.version + 1,
                    versionNonce: el.versionNonce,
                    updated: Date.now()
                  }
                : e
            )
          : [...current, el],
        ...(live ? {} : {appState: {selectedElementIds: {[id ?? el.id]: true}}}),
        captureUpdate: CaptureUpdateAction.IMMEDIATELY
      })
      if (!live) api.setActiveTool({type: 'selection'})
      if (live) save(false)
      close()
    } catch {
      if (turn !== revision.current) return
      fail(true)
      save(false)
    }
  }

  const tools = {
    mode,
    change,
    notify,
    finish: () => {
      if (live) flush(true)
      if (mode === 'cut') {
        show(true)
        setMode('rotate')
      }
    }
  }
  useEffect(() => {
    if (pending) {
      flush(false)
      void commit()
    }
  }, [pending])
  const cells = grid && (
    <div
      className={s.cells}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onKeyUp={(e) => e.stopPropagation()}
      style={{gridTemplateColumns: 'repeat(' + p.cols + ',1fr)'}}
    >
      {Array.from({length: p.rows * p.cols}, (_, i) => {
        const key = Math.floor(i / p.cols) + '-' + (i % p.cols)
        return (
          <input
            key={key}
            aria-label={'Ячейка ' + (i + 1)}
            value={p.cells[key] ?? ''}
            maxLength={200}
            onBlur={live ? persistCells : undefined}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
              change({text: true, cells: {...p.cells, [key]: e.target.value}})
              if (live) {
                dirty.current = true
                clearTimeout(saveTimer.current)
                saveTimer.current = setTimeout(() => latest.current(), 600)
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') e.currentTarget.blur()
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                const next = e.currentTarget.parentElement?.children[i + p.cols] as HTMLInputElement
                if (next) next.focus()
                else e.currentTarget.blur()
              }
            }}
          />
        )
      })}
    </div>
  )
  function dragGraph(e: React.PointerEvent<SVGRectElement>) {
    if (!graphDrag.current || !e.isPrimary) return
    const {x, y} = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse())
    const clamp = (v: number) => Math.max(-5, Math.min(5, Math.round(v)))
    const gx = (x - 320) / 32,
      gy = (190 - y) / 32
    if (kind === 'wave') {
      if (graphDrag.current === 'circle') {
        const theta = Math.atan2(204 - y, x - 118) / rad
        const base = (theta - p.phase) / p.freq
        const turns = Math.round(((p.angle - base) * p.freq) / 360)
        const val = base + (360 * turns) / p.freq
        change({angle: Math.round(p.freq === 1 ? (val + 360) % 360 : Math.min(360, Math.max(0, val)))})
      } else change({angle: Math.round(Math.max(0, Math.min(360, (x - 242) / 56 / rad)))})
    } else if (kind === 'coords') {
      if (graphDrag.current === 'nearest')
        graphDrag.current = Math.hypot(gx - p.a, gy - p.b) < Math.hypot(gx - p.c, gy - p.d) ? 'A' : 'B'
      change(graphDrag.current === 'A' ? {a: clamp(gx), b: clamp(gy)} : {c: clamp(gx), d: clamp(gy)})
    } else if (kind === 'graph') change({c: clamp(gy - p.a * gx * gx - p.b * gx)})
  }
  if (live && kind) {
    const {view, selected, edit} = live
    const zoom = view.zoom.value
    const flip = selected.type === 'image' ? 'scale(' + selected.scale.join(',') + ')' : undefined
    const wave = kind === 'wave'
    return (
      <div
        className={s.live}
        style={{
          left: (selected.x + view.scrollX) * zoom,
          top: (selected.y + view.scrollY) * zoom,
          width: selected.width * zoom,
          height: selected.height * zoom,
          transform: 'rotate(' + selected.angle + 'rad)'
        }}
      >
        <div className={s.liveBar} onPointerDown={(e) => e.stopPropagation()}>
          <button onClick={() => edit({kind, p})}>
            <Pencil size={14} />
            {error ? 'Ошибка сохранения' : 'Изменить'}
          </button>
          <MoveModel api={api} id={selected.id} zoom={zoom} />
          {wave && (
            <button
              onClick={() => {
                if (run) flush(true)
                play(!run)
              }}
            >
              {run ? <Pause size={14} /> : <Play size={14} />}
              {run ? 'Пауза' : 'Запустить'}
            </button>
          )}
          {solid &&
            (['rotate', 'cut', 'line', 'draw'] as Mode[]).map((m, i) => (
              <button
                key={m}
                aria-pressed={mode === m}
                onClick={() => {
                  notify('')
                  setMode(m)
                }}
              >
                {['Вращать', 'По 3 точкам', 'Отрезок', 'Перо'][i]}
              </button>
            ))}
        </div>
        <div style={{position: 'absolute', inset: 0, transform: flip}}>
          <svg
            ref={svg}
            width={width}
            height={height}
            viewBox={'0 0 ' + width + ' ' + height}
            preserveAspectRatio='none'
            fontFamily='Arial'
            fontSize='16'
            fill={ink}
            style={{width: '100%', height: '100%'}}
          >
            {!grid && <rect width='100%' height='100%' fill='white' />}
            {solid ? <Solid p={p} tools={tools} /> : <Drawing kind={kind} p={p} />}
            {(wave || kind === 'graph' || kind === 'coords') && (
              <rect
                data-graph=''
                x={wave ? 12 : 145}
                y={wave ? 60 : 15}
                width={wave ? 610 : 350}
                height={wave ? 290 : 350}
                fill='transparent'
                onPointerDown={(e) => {
                  if (!e.isPrimary || e.button !== 0) return
                  e.stopPropagation()
                  play(false)
                  e.currentTarget.setPointerCapture(e.pointerId)
                  const local = new DOMPoint(e.clientX, e.clientY).matrixTransform(
                    e.currentTarget.getScreenCTM()!.inverse()
                  )
                  graphDrag.current = wave && local.x < 225 ? 'circle' : 'nearest'
                  dragGraph(e)
                }}
                onPointerMove={dragGraph}
                onLostPointerCapture={() => {
                  graphDrag.current = ''
                  flush(true)
                }}
              />
            )}
          </svg>
          {cells}
        </div>
        {solid && (details || message || mode === 'cut') && (
          <div className={s.liveInfo}>
            {message || (mode === 'cut' ? 'Укажите точку ' + ('ABC'[p.anchors.length] || 'A') : <Measurements p={p} />)}
            <button onClick={() => edit({kind, p})}>Параметры</button>
          </div>
        )}
        {kind === 'graph' && (
          <div className={s.liveInfo}>
            {keys.slice(0, 3).map((k, i) => (
              <label key={k}>
                {k} = {p[k]}
                <input
                  aria-label={k}
                  type='range'
                  min={i ? -5 : -3}
                  max={i ? 5 : 3}
                  step={i ? 1 : 0.1}
                  value={p[k]}
                  onPointerDown={(e) => e.stopPropagation()}
                  onChange={(e) => change({[k]: +e.target.value})}
                  onPointerUp={() => flush(true)}
                  onKeyUp={() => flush(true)}
                />
              </label>
            ))}
          </div>
        )}
      </div>
    )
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
            setMode('rotate')
            notify('')
            show(false)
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
                  <button
                    className={s.primary}
                    onClick={() => {
                      setMode('rotate')
                      play(!run)
                    }}
                  >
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
                  <select
                    aria-label='Тело'
                    value={p.body}
                    onChange={(e) => {
                      change({body: e.target.value as Body})
                      setMode('rotate')
                    }}
                  >
                    {Object.entries(bodies).map(([id, title]) => (
                      <option key={id} value={id}>
                        {title}
                      </option>
                    ))}
                  </select>
                  {!['sphere', 'cube', 'tetra', 'octa'].includes(p.body) && field('h', 'Высота', 0.5, 10, 0.1)}
                  {field(
                    'r',
                    p.body === 'box'
                      ? 'Ширина'
                      : p.body === 'cube'
                        ? 'Ребро'
                        : p.body === 'sphere' || p.body === 'octa'
                          ? 'Радиус'
                          : 'Радиус основания',
                    0.5,
                    10,
                    0.1
                  )}
                  {p.body === 'box' && field('depth', 'Глубина', 0.5, 10, 0.1)}
                  {['prism', 'pyramid', 'truncated'].includes(p.body) && field('n', 'Сторон основания', 3, 12)}
                  {['truncated', 'frustum'].includes(p.body) &&
                    field('topRatio', 'Отношение радиусов', 0.1, 0.95, 0.05)}
                  {(p.strokes.length > 0 || p.anchors.length > 0) && (
                    <small>Смена тела или его размеров удалит построения.</small>
                  )}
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
              {solid && (
                <SectionTools
                  p={p}
                  mode={mode}
                  switchMode={(next) => {
                    play(false)
                    setMode(next)
                    notify('')
                  }}
                  change={change}
                  message={message}
                  details={details}
                  show={show}
                />
              )}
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
                        {solid ? <Solid p={p} tools={tools} /> : <Drawing kind={kind} p={p} />}
                      </>
                    )}
                  </svg>
                  {grid && p.text && cells}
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
