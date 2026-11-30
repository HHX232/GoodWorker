'use client'

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import styles from './VideoCallPage.module.scss'

interface Entry {
  outcome?: Status
  categories: { category: { translations: { name: string }[] } }[]
}

const statuses = {
  unresolved: { color: '#ec6580', label: 'Не исправил' },
  self: { color: '#e6aa37', label: 'Исправил сам' },
  progress: { color: '#32a56f', label: 'Справился с прошлой ошибкой' },
  unknown: { color: '#9894a6', label: 'Другой исход' },
}
type Status = keyof typeof statuses
const series = Object.entries(statuses)


function Cubes({ x = 0, y = 0, width = 0, height = 0, value, fill }: {
  x?: number; y?: number; width?: number; height?: number; value?: number | number[]; fill?: string
}) {
  const count = Array.isArray(value) ? value[1] - value[0] : value ?? 0
  const pitch = count ? height / count : 0
  const side = Math.max(0, Math.min(width - 2, pitch - 2))
  return <g>{Array.from({ length: count }, (_, index) => (
    <rect key={index} x={x + (width - side) / 2} y={y + height - (index + 1) * pitch + (pitch - side) / 2}
      width={side} height={side} rx={Math.min(3, side / 4)} fill={fill} />
  ))}</g>
}

export function LessonRuleChart({ entries }: { entries: Entry[] }) {
  const groups = new Map<string, { rule: string; total: number } & Record<Status, number>>()
  for (const entry of entries) {
    const rule = entry.categories[0]?.category.translations[0]?.name ?? 'Без правила'
    const group = groups.get(rule) ?? { rule, total: 0, unresolved: 0, self: 0, progress: 0, unknown: 0 }
    group[entry.outcome ?? 'unknown']++
    group.total++
    groups.set(rule, group)
  }
  const data = [...groups.values()]
  if (!data.length) return null

  const max = Math.max(...data.map(group => group.total))
  return (
    <section className={styles.ruleChart} aria-label="Ошибки по правилам">
      <h3>Ошибки по правилам</h3>
      <div className={styles.ruleLegend}>
        {series.map(([key, status]) => (
          <span key={key}><i style={{ background: status.color }} aria-hidden="true" />{status.label}</span>
        ))}
      </div>
      <div style={{ overflowX: 'auto' }}>
        <div style={{ width: data.length * 78 + 42, minWidth: 145 }}>
          <ResponsiveContainer width="100%" height={Math.max(164, max * 16 + 68)}>
            <BarChart data={data} maxBarSize={29} accessibilityLayer margin={{ top: 10, right: 8, bottom: 4, left: 0 }}>
              <CartesianGrid vertical={false} stroke="#e8e3f5" />
              <YAxis width={30} allowDecimals={false} domain={[0, Math.max(max, 3)]} />
              <XAxis dataKey="rule" height={50} interval={0} tick={{ fontSize: 10 }} tickFormatter={rule => rule.length > 15 ? rule.slice(0, 14) + '…' : rule} />
              <Tooltip />
              {series.map(([key, status]) => (
                <Bar key={key} stackId="records" dataKey={key} name={status.label} fill={status.color} shape={Cubes} isAnimationActive={false} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  )
}
