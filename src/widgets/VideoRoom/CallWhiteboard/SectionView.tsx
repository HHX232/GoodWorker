import React, {useRef} from 'react'
import {geometry, dot, type Point, sectionDefaults} from './sectionModel'
import s from './BoardModels.module.scss'

type Settings = Parameters<typeof geometry>[0] & {plane: boolean}
export type Mode = 'rotate' | 'draw' | 'cut' | 'line'
type Tools = {
  mode: Mode
  change: (patch: Partial<Settings>) => void
  notify: (message: string) => void
  finish: () => void
}
const fmt = (x: number) => +x.toFixed(3)
export function Solid({p, tools}: {p: Settings; tools?: Tools}) {
  const {vertices, faces, edges, cut, plane, area, d, project, view, hit, through, round, sphere, type} = geometry(p)
  const poly = (points: Point[]) => points.map((q) => project(q).join(',')).join(' ')
  const drag = useRef<{x: number; y: number; yaw: number; pitch: number; stroke: Point[]} | null>(null)
  function local(event: React.PointerEvent<SVGRectElement>) {
    const matrix = event.currentTarget.getScreenCTM()!
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
  }
  function down(e: React.PointerEvent<SVGRectElement>) {
    if (!tools || !e.isPrimary || e.button !== 0) return
    e.stopPropagation()
    const {mode, change, notify, finish} = tools
    const {x, y} = local(e)
    const point = hit(x, y)
    notify('')
    if (mode !== 'rotate' && !point) {
      notify('Выберите точку на поверхности тела')
      return
    }
    if (mode === 'cut' && point) {
      const anchors = p.anchors.length === 3 ? [point] : [...p.anchors, point]
      if (anchors.length < 3) {
        change({anchors})
        return
      }
      const plane = through(anchors)
      if (!plane) {
        notify('Выберите третью точку вне прямой')
        return
      }
      change({...plane, anchors})
      finish()
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {x, y, yaw: p.yaw, pitch: p.pitch, stroke: point ? [point] : []}
  }
  function move(e: React.PointerEvent<SVGRectElement>) {
    const start = drag.current
    if (!tools || !start || !e.isPrimary) return
    const {x, y} = local(e)
    if (tools.mode === 'rotate') {
      tools.change({yaw: (start.yaw - (x - start.x) * 0.55) % 360, pitch: (start.pitch + (y - start.y) * 0.55) % 360})
      return
    }
    const point = hit(x, y)
    if (!point || !start.stroke.length) return
    if (tools.mode === 'line') start.stroke = [start.stroke[0], point]
    else if (start.stroke.length < 300) start.stroke.push(point)
    const strokes =
      start.stroke.length === 2 && start.stroke[0] !== p.strokes.at(-1)?.[0] ? p.strokes : p.strokes.slice(0, -1)
    tools.change({strokes: [...strokes.slice(-39), [...start.stroke]]})
  }
  function end(e: React.PointerEvent<SVGRectElement>) {
    if (!drag.current || !e.isPrimary) return
    drag.current = null
    tools?.finish()
  }
  return (
    <>
      {sphere && (
        <>
          <circle cx={320} cy={196} r={135} fill='#e1e3ff' stroke='#424468' strokeWidth={2} />
          {[0, 1, 2].map((axis) => (
            <polyline
              key={axis}
              fill='none'
              stroke='#787ba3'
              strokeDasharray='5 5'
              points={poly(
                Array.from({length: 97}, (_, i) => {
                  const t = (i * Math.PI) / 48
                  const pt: Point = [p.r * Math.cos(t), p.r * Math.sin(t), 0]
                  return [...pt.slice(axis), ...pt.slice(0, axis)] as Point
                })
              )}
            />
          ))}
        </>
      )}
      {faces.map(
        ({points, normal}, i) =>
          dot(normal, view) > 0 && (
            <polygon
              key={i}
              points={poly(points)}
              stroke={round ? '#dfdefa' : 'none'}
              fill={`hsl(245 68% ${94 + normal[2] * 2 - dot(normal, view) * 5}%)`}
            />
          )
      )}
      {p.plane && <polygon points={poly(plane)} fill='#534ab715' stroke='#6355d3' strokeWidth={1.7} />}
      {edges.map(({i, j, visible, hidden}, idx) => {
        if (round && Math.min(i, j) < 120 && Math.max(i, j) >= 120 && !(hidden && visible)) return null
        return (
          <polyline
            key={idx}
            points={poly([vertices[i], vertices[j]])}
            stroke='#343750'
            opacity={visible ? 1 : 0.45}
            strokeDasharray={visible ? '' : '5 5'}
            strokeWidth={2}
            strokeLinecap='round'
          />
        )
      })}
      <polygon points={poly(cut)} fill='#fbbf245a' stroke='#b45309' strokeWidth={2.6} />
      {!round &&
        !sphere &&
        cut.map((pt, i) => {
          const [x, y] = project(pt)
          return (
            <g key={i} fill='#a34408'>
              <circle cx={x} cy={y} r={4} />
              <text x={x + 7} y={y - 6}>
                {i + 1}
              </text>
            </g>
          )
        })}
      {p.strokes.map((line, i) => (
        <polyline
          key={i}
          points={poly(line)}
          stroke='#d52d67'
          strokeWidth={3.5}
          strokeLinecap='round'
          strokeLinejoin='round'
          fill='none'
        />
      ))}
      {p.anchors.map((pt, i) => {
        const [x, y] = project(pt)
        return (
          <g key={i}>
            <circle cx={x} cy={y} r={6} stroke='white' strokeWidth={2} fill='#5246bc' />
            <text x={x - 18} y={y - 8} fill='#383078'>
              {'ABC'[i]}
            </text>
          </g>
        )
      })}
      <text x={320} y={412} textAnchor='middle'>
        {type} · S {round ? '≈' : '='} {fmt(area)} · d = {fmt(d)}
      </text>
      {tools && (
        <rect
          data-orbit=''
          x={8}
          y={8}
          width={624}
          height={380}
          fill='transparent'
          style={{touchAction: 'none', cursor: tools.mode === 'rotate' ? 'grab' : 'crosshair'}}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
        />
      )}
    </>
  )
}
export function SectionTools({
  p,
  mode,
  switchMode,
  change,
  message,
  details,
  show
}: {
  p: Settings
  mode: Mode
  switchMode: (mode: Mode) => void
  change: Tools['change']
  message: string
  details: boolean
  show: (open: boolean) => void
}) {
  const g = geometry(p)
  return (
    <div className={s.sectionTools}>
      <div>
        {(['rotate', 'cut', 'line', 'draw'] as Mode[]).map((key, i) => (
          <button type='button' key={key} aria-pressed={mode === key} onClick={() => switchMode(key)}>
            {['Вращать', 'По 3 точкам', 'Отрезок', 'Перо'][i]}
          </button>
        ))}
        <button type='button' onClick={() => show(!details)} aria-expanded={details}>
          Параметры
        </button>
      </div>
      <small>
        {message ||
          (mode === 'rotate'
            ? 'Потяните за фигуру, чтобы повернуть её'
            : mode === 'cut'
              ? p.anchors.length === 3
                ? 'Сечение построено. Выберите точку для нового сечения.'
                : `Поставьте точку ${'ABC'[p.anchors.length]} на теле. Между точками можно вращать фигуру.`
              : mode === 'line'
                ? 'Проведите отрезок между точками на теле'
                : 'Рисуйте по поверхности тела')}
      </small>
      {details && (
        <div className={s.metrics}>
          <strong>{g.type}</strong>
          <span>
            Площадь {g.round ? '≈' : ''} {fmt(g.area)}
          </span>
          {g.cut.length > 2 && (
            <span>
              Периметр {g.round ? '≈' : ''} {fmt(g.perimeter)}
            </span>
          )}
          <span>Нормаль ({g.normal.map(fmt).join('; ')})</span>
          <span>d = {fmt(g.d)}</span>
        </div>
      )}
      <div>
        <button type='button' onClick={() => change({yaw: sectionDefaults.yaw, pitch: sectionDefaults.pitch})}>
          Исходный вид
        </button>
        {p.anchors.length > 0 && (
          <button type='button' onClick={() => change({anchors: []})}>
            Убрать точки
          </button>
        )}
        {p.strokes.length > 0 && (
          <button type='button' onClick={() => change({strokes: p.strokes.slice(0, -1)})}>
            Отменить линию
          </button>
        )}
      </div>
    </div>
  )
}
