// Dev-палитры «Сегодня» (история 37): общий выбор для страницы /today и тоста.
// На проде палитра всегда дефолтная (жёлтая): localStorage там не читается.
import { useSyncExternalStore } from 'react'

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

/** Текущая палитра — ставить в `data-palette` на корень с `@include tokens.today-tokens`. */
export function usePalette(): Palette {
  return useSyncExternalStore(subscribe, read, () => 'yellow')
}

export function choosePalette(id: Palette) {
  try { localStorage.setItem(KEY, id) } catch { /* без localStorage выбор не запомнится */ }
  // кадр с новой палитрой рисуется без transition (см. _todayTokens.scss), затем переходы возвращаются
  const root = document.documentElement
  root.setAttribute('data-today-palette-switch', '')
  window.dispatchEvent(new Event(EVENT))
  requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute('data-today-palette-switch')))
}
