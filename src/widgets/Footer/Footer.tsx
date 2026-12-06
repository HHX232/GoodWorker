'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useNearViewport } from '@/shared/hooks/useNearViewport'
import styles from './Footer.module.scss'

const FooterScene = dynamic(() => import('./FooterScene'), { ssr: false })

const QUICK_LINKS = [
  { key: 'register', href: '/register' },
  { key: 'tutorCatalog', href: '/teachers' },
  { key: 'pdfToTest', href: '/info-pdf-to-test' },
  { key: 'courses', href: '/workflows-list' }
] as const

const PRODUCT_LINKS = [
  { key: 'videoCalls', href: '/call' },
  { key: 'posts', href: '/posts' },
  { key: 'pricing', href: '/vip' }
] as const

const ACCOUNT_LINKS = [
  { key: 'forStudents', href: '/student-calendar' },
  { key: 'forTeachers', href: '/calendar' }
] as const

const SUPPORT_LINKS = [
  { key: 'feedback', href: '/feedback' },
  { key: 'complaints', href: '/complaints' }
] as const

const LEGAL_LINKS = [
  { key: 'refund', href: '/refund' },
  { key: 'cookies', href: '/cookies' },
  { key: 'deletion', href: '/account-deletion' },
  { key: 'terms', href: '/terms' },
  { key: 'privacy', href: '/privacy' }
] as const

/**
 * Футер главной страницы: серые дрейфующие wireframe-фигуры фоном на всю
 * высоту, текст на панелях с backdrop-filter: blur. Выбран по итогам
 * дизайн-витрины в `src/experiments/footer-variants/` (вариант «И1»).
 * `forStudents`/`forTeachers`/`videoCalls` ведут на страницы личного
 * кабинета — незалогиненного посетителя они уводят на `/login`, это
 * ожидаемое поведение, не заглушка.
 */
export default function Footer({ prefetch }: { prefetch?: boolean }) {
  const t = useTranslations('Footer')
  const [containerRef, near] = useNearViewport<HTMLDivElement>()

  return (
    <footer className={styles.footer}>
      <div className={styles.stage} ref={containerRef} />
      {near && <FooterScene containerRef={containerRef} />}

      <div className={styles.inner}>
        <div className={styles.columns}>
          <nav className={`${styles.panel} ${styles.col}`} aria-label={t('quickLinks')}>
            <p className={styles.colTitle}>{t('quickLinks')}</p>
            {QUICK_LINKS.map((link) => (
              <Link prefetch={prefetch} key={link.key} href={link.href}>{t(link.key)}</Link>
            ))}
          </nav>
          <div className={`${styles.panel} ${styles.col}`}>
            <p className={styles.colTitle}>{t('productHeading')}</p>
            {PRODUCT_LINKS.map((link) => (
              <Link prefetch={prefetch} key={link.key} href={link.href}>
                {t(link.key)}
              </Link>
            ))}
          </div>

          <div className={`${styles.panel} ${styles.col}`}>
            <p className={styles.colTitle}>{t('accountHeading')}</p>
            {ACCOUNT_LINKS.map((link) => (
              <Link prefetch={prefetch} key={link.key} href={link.href}>
                {t(link.key)}
              </Link>
            ))}
          </div>

          <div className={`${styles.panel} ${styles.col}`}>
            <p className={styles.colTitle}>{t('supportHeading')}</p>
            {SUPPORT_LINKS.map((link) => (
              <Link prefetch={prefetch} key={link.key} href={link.href}>
                {t(link.key)}
              </Link>
            ))}
          </div>

          <div className={`${styles.panel} ${styles.col}`}>
            <Link prefetch={prefetch} className={styles.colTitle} href="/legal">{t('legalHeading')}</Link>
            {LEGAL_LINKS.map((link) => (
              <Link prefetch={prefetch} key={link.key} href={link.href}>
                {t(link.key)}
              </Link>
            ))}
          </div>
        </div>

        <div className={`${styles.panel} ${styles.bottomBar}`}>
          <p>{t('copyright', { year: new Date().getFullYear() })}</p>
        </div>
      </div>
    </footer>
  )
}
