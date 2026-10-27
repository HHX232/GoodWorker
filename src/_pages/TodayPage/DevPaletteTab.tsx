'use client'

// Dev-инструмент (история 37): плавающий таб палитр страницы «Сегодня». Строки — литералы, без i18n.
// На проде таба нет; логика палитры — src/shared/lib/today/todayPalette.ts.
import { DEV, PALETTES, choosePalette, type Palette } from '@/shared/lib/today/todayPalette'
import styles from './TodayPage.module.scss'

export function DevPaletteTab({ value }: { value: Palette }) {
  if (!DEV) return null
  return (
    <div className={styles.devTab} role='group' aria-label='Палитра страницы (dev)'>
      <span className={styles.devLabel}>Палитра · dev</span>
      {PALETTES.map(p => (
        <button key={p.id} type='button' className={styles.devOpt} aria-pressed={value === p.id} onClick={() => choosePalette(p.id)}>
          <span className={styles.devSwatch} style={{ background: p.swatch }} aria-hidden />
          {p.label}
        </button>
      ))}
    </div>
  )
}
