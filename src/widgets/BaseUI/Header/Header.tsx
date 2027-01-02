'use client'
import { useOfferStatus } from '@/widgets/FirstServiceReminder/useOfferStatus'
import { SlidersHorizontal } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { LangSwitcher } from '../LangSwitcher/LangSwitcher'
import { ProfilePreview } from '@/widgets/ProfilePreview/ProfilePreview'
import { DevLogoPreview } from './DevLogoPreview'
import { HomeNavigation } from './HomeNavigation'
import { HeaderSearch } from './HeaderSearch'
import { NotificationBell } from './NotificationBell'
import { ChatHeaderIcon } from './ChatHeaderIcon'
import { WalletBadge } from '@/widgets/Wallet/WalletBadge/WalletBadge'
import { FilesHeaderIcon } from './FilesHeaderIcon'
import { PomodoroButton } from '@/widgets/Pomodoro/PomodoroButton'
import { NavProgress } from '@/shared/ui/NavProgress/NavProgress'
import Link from 'next/link'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { usePathname } from 'next/navigation'
import { useThemeCtx } from '@/app/providers/ThemeContext'
import styles from './Header.module.scss'

const LogoBigUrl = '/logos/wordmark-2-light.png'
const LogoMobileUrl = '/logos/MobileLogo.svg'

const NAV_LINKS = [
  { href: '/teachers', key: 'sub_teachers' },
  { href: '/posts', key: 'sub_posts' },
] as const

function Header({ tutorOffer = false }: { tutorOffer?: boolean }) {
  const t = useTranslations('Header')
  const tLanding = useTranslations('LandingPage')
  const pathname = usePathname()
  const { isDark, toggleTheme } = useThemeCtx()

  const [utilitiesOpen, setUtilitiesOpen] = useState(false)
  const isCatalog = pathname === '/teachers' || pathname.startsWith('/teachers/')
  const showHomeNavigation = isCatalog || pathname === '/teacher-profile' || pathname === '/' || pathname === '/topic-quiz' || pathname.startsWith('/topic-quiz/')
  const { needsOffer } = useOfferStatus(showHomeNavigation)
  const isProfilePage = pathname.startsWith('/profile')

  const profileRoute = ['/teacher-profile', '/student-profile'].includes(pathname) || pathname.startsWith('/users/')
  const hasUtilities = showHomeNavigation || profileRoute
  const nav = useTranslations('NavBar')
  const header = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = header.current
    if (!el || !profileRoute) return
    const resize = () => document.documentElement.style.setProperty('--profile-header-height', el.offsetHeight + 'px')
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    return () => {
      observer.disconnect()
      document.documentElement.style.removeProperty('--profile-header-height')
    }
  }, [profileRoute])

  // These landings provide their own navigation.
  if ((pathname === '/info-teachers' && !tutorOffer) || pathname.startsWith('/info-pdf-to-test') || pathname === '/info-teachers/lesson' || pathname === '/info-teachers/board') return null

  return (
    <header ref={header} className={styles.wrapper} data-study-header={pathname === '/teacher-profile' ? '' : undefined}>
      <NavProgress />
      <div className={`${styles.inner} ${showHomeNavigation ? styles.home_inner : ''} container`}>
        {process.env.NODE_ENV === 'development' && !showHomeNavigation ? <DevLogoPreview /> : (
          <Link href='/'>
            <Image className={styles.logo_big} width={190} height={50} alt='GoodWorker' src={LogoBigUrl} />
          </Link>
        )}
        <Link href='/'>
          <Image className={styles.logo_small} width={100} height={100} alt={t('catalog')} src={LogoMobileUrl} />
        </Link>

        {isProfilePage ? (
          <nav className={styles.center_nav}>
            {NAV_LINKS.map(({ href, key }) => (
              <Link
                key={href}
                href={href}
                className={`${styles.center_nav_link} ${pathname.startsWith(href) ? styles.center_nav_link_active : ''}`}
              >
                {tLanding(key)}
              </Link>
            ))}
          </nav>
        ) : showHomeNavigation ? (
          <HomeNavigation needsOffer={needsOffer} />
        ) : (
          <HeaderSearch />
        )}

        {hasUtilities && <button type="button" className={styles.utility_toggle} aria-label={nav('settings')}
          aria-expanded={utilitiesOpen} aria-controls="header-utilities" onClick={() => setUtilitiesOpen(open => !open)}>
          <SlidersHorizontal size={19} aria-hidden />
        </button>}
        <div id={hasUtilities ? 'header-utilities' : undefined} className={styles.right_group}
          data-utility-open={hasUtilities && utilitiesOpen ? '' : undefined}
          onKeyDown={event => { if (event.key === 'Escape') setUtilitiesOpen(false) }}>
          <button
            className={`${styles.theme_btn} ${isDark ? styles.theme_btn_active : ''}`}
            onClick={toggleTheme}
            aria-label="Toggle theme"
          >
            {isDark ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="5"/>
                <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
              </svg>
            )}
          </button>
          <PomodoroButton />
          <LangSwitcher />
          <NotificationBell />
          <ChatHeaderIcon />
          <FilesHeaderIcon />
          <WalletBadge />
        </div>
        <div className={styles.profile_slot}>
          <ProfilePreview compact={showHomeNavigation} />
        </div>
      </div>
    </header>
  )
}

export default Header
