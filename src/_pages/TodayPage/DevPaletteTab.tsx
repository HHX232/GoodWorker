'use client'

// Dev-инструмент (история 37): плавающий таб палитр страницы «Сегодня». Строки — литералы, без i18n.
// На проде таба нет и палитра всегда дефолтная (жёлтая): localStorage там не читается.
import { useSyncExternalStore } from 'react'
import styles from './TodayPage.module.scss'

export const PALETTES = [
  { id: 'yellow', label: 'Жёлтая', swatch: '#f6d37c' },
  { id: 'main', label: 'Главная', swatch: '#ed0606' },
  { id: 'storage', label: 'Хранилище', swatch: '#5b4df0' },
] as const
export type Palette = (typeof PALETTES)[number]['id']

const KEY = 'gw-today-palette'
const EVENT = 'gw-today-palette'
export const DEV = process.env.NODE_ENV !== 'production'

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener(EVENT, cb)
    window.removeEventListener('storage', cb)
  }
}
const read = (): Palette => {
  if (!DEV) return 'yellow'
  try {
    const v = localStorage.getItem(KEY)
    return PALETTES.some(p => p.id === v) ? (v as Palette) : 'yellow'
  } catch {
    return 'yellow'
  }
}

export function usePalette(): Palette {
  return useSyncExternalStore(subscribe, read, () => 'yellow')
}

function choose(id: Palette) {
  try { localStorage.setItem(KEY, id) } catch { /* без localStorage выбор не запомнится */ }
  window.dispatchEvent(new Event(EVENT))
}

export function DevPaletteTab({ value }: { value: Palette }) {
  if (!DEV) return null
  return (
    <div className={styles.devTab} role='group' aria-label='Палитра страницы (dev)'>
      <span className={styles.devLabel}>Палитра · dev</span>
      {PALETTES.map(p => (
        <button key={p.id} type='button' className={styles.devOpt} aria-pressed={value === p.id} onClick={() => choose(p.id)}>
          <span className={styles.devSwatch} style={{ background: p.swatch }} aria-hidden />
          {p.label}
        </button>
      ))}
    </div>
  )
}
