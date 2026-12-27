'use client'

import { FC } from 'react'
import styles from './LanguageSelect.module.scss'
import { FlagIcon } from '@/shared/ui/FlagIcon/FlagIcon'

export interface LangDef {
  code: string
  native: string
  flag: string
}

export const TEACHER_LANGUAGES: LangDef[] = [
  { code: 'ru', native: 'Русский',    flag: 'RU' },
  { code: 'en', native: 'English',    flag: 'GB' },
  { code: 'zh', native: '中文',       flag: 'CN' },
  { code: 'hi', native: 'हिन्दी',     flag: 'IN' },
  { code: 'es', native: 'Español',    flag: 'ES' },
  { code: 'fr', native: 'Français',   flag: 'FR' },
  { code: 'de', native: 'Deutsch',    flag: 'DE' },
  { code: 'ar', native: 'العربية',    flag: 'SA' },
  { code: 'pt', native: 'Português',  flag: 'BR' },
  { code: 'ja', native: '日本語',     flag: 'JP' },
  { code: 'ko', native: '한국어',     flag: 'KR' },
  { code: 'tr', native: 'Türkçe',    flag: 'TR' },
  { code: 'it', native: 'Italiano',   flag: 'IT' },
  { code: 'uk', native: 'Українська', flag: 'UA' },
  { code: 'kk', native: 'Қазақша',   flag: 'KZ' },
]

interface Props {
  value: string[]
  onChange: (langs: string[]) => void
  label?: string
  muted?: boolean
}

const CheckIcon = () => (
  <svg className={styles.check} width='13' height='13' viewBox='0 0 14 14' fill='none'>
    <path d='M3 7.3L5.6 10L11 4.3' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round' />
  </svg>
)

const LanguageSelect: FC<Props> = ({ value, onChange, muted, label = 'Языки преподавания' }) => {
  const toggle = (code: string) => {
    onChange(
      value.includes(code)
        ? value.filter((l) => l !== code)
        : [...value, code]
    )
  }

  return (
    <div className={styles.wrapper} data-muted={muted || undefined}>
      {label && !muted && <label className={styles.label}>{label}</label>}
      <div className={styles.grid} role='group' aria-label={label}>
        {TEACHER_LANGUAGES.map((lang) => {
          const selected = value.includes(lang.code)
          return (
            <button
              key={lang.code}
              type="button"
              role="checkbox"
              aria-checked={selected}
              className={`${styles.chip} ${selected ? styles.selected : ''}`}
              onClick={() => toggle(lang.code)}
            >
              <FlagIcon code={lang.flag} width={18} className={styles.flagIcon} />
              <span className={styles.native}>{lang.native}</span>
              {selected && <CheckIcon />}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default LanguageSelect
