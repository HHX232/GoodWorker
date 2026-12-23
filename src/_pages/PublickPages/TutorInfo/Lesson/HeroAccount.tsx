'use client'

import {useThemeCtx} from '@/app/providers/ThemeContext'
import {authLink} from '@/shared/lib/authReturn'
import {Moon, Sun} from 'lucide-react'
import {useSession} from 'next-auth/react'
import Link from 'next/link'
import s from './Hero.module.scss'

export function HeroAccount() {
  const {isDark, toggleTheme} = useThemeCtx()
  const {data: session, status} = useSession()
  const role = session?.user?.role
  const profile = role === 'TEACHER' || role === 'ADMIN' ? '/teacher-profile' : '/student-profile'
  const ThemeIcon = isDark ? Sun : Moon

  return (
    <div className={s.account}>
      <button type="button" onClick={toggleTheme} aria-label={isDark ? 'Включить светлую тему' : 'Включить тёмную тему'}>
        <ThemeIcon size={20} aria-hidden />
      </button>
      {status === 'loading' ? (
        <span className={s.login} aria-busy="true" />
      ) : (
        <Link className={s.login} href={session?.user ? profile : authLink('/login', process.env.NODE_ENV === 'production' ? '/info-teachers' : '/info-teachers/lesson')} prefetch={false}>
          {session?.user ? 'Профиль' : 'Войти'}
        </Link>
      )}
    </div>
  )
}
