'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import styles from './Header.module.scss'

const logos = [
  { id: '0', label: 'Исходный', src: '/logos/BigLogo.svg' },
  { id: '1', label: 'V1', src: '/logos/dev/wordmark-1.png' },
  { id: '2', label: 'V2', src: '/logos/wordmark-2.png' },
  { id: '2-light', label: 'V2−', src: '/logos/wordmark-2-light.png' },
  { id: '3', label: 'V3', src: '/logos/dev/wordmark-3.png' },
]
const storageKey = 'gw-dev-header-logo:v2-light-base'

export function DevLogoPreview() {
  const [selected, setSelected] = useState(logos[3])

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      const logo = logos.find(item => item.id === saved)
      if (logo) setSelected(logo)
    } catch { /* Storage is optional. */ }
  }, [])

  function select(logo: typeof logos[number]) {
    setSelected(logo)
    try { localStorage.setItem(storageKey, logo.id) } catch { /* Preview still works. */ }
  }

  return (
    <div className={styles.devLogo}>
      <Link href="/">
        <img className={styles.logo_big} src={selected.src} width="190" height="50" alt="GoodWorker" />
      </Link>
      <div className={styles.logoChoices} role="group" aria-label="Вариант логотипа">
        {logos.map(logo => (
          <button type="button" key={logo.id} aria-pressed={logo === selected} onClick={() => select(logo)}>
            {logo.label}
          </button>
        ))}
      </div>
    </div>
  )
}
