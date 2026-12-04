'use client'

import {useMe} from '@/features/hooks/User/useMe'
import { ProfileAvatar } from '@/shared/ui/ProfileAvatar/ProfileAvatar'
import { profileEmail } from '@/shared/lib/profileEmail'
import Link from 'next/link'
import {useTranslations} from 'next-intl'
import styles from './ProfilePreview.module.scss'

export function ProfilePreview() {
  const t = useTranslations('Header')
  const {data: user, isLoading} = useMe()

  if (isLoading) {
    return (
      <div className={styles.skeleton}>
        <div className={styles.skeletonText}>
          <div className={styles.skeletonLine} />
          <div className={styles.skeletonLineSm} />
        </div>
        <div className={styles.skeletonAvatar} />
      </div>
    )
  }

  if (!user) {
    return (
      <Link href='/login' className={styles.wrapper}>
        <div className={styles.info}>
          <p className={styles.name}>{t('loginTitle')}</p>
          <p style={{whiteSpace: 'nowrap'}} className={styles.username}>
            {t('loginSub')}
          </p>
        </div>
        <div className={styles.avatarWrap}>
          <span className={styles.initials}>?</span>
        </div>
      </Link>
    )
  }

  const href = user.role === 'TEACHER' ? '/teacher-profile' : '/student-profile'
  const email = profileEmail(user.email)

  return (
    <Link href={href} className={styles.wrapper}>
      <div className={styles.info}>
        <p className={styles.name}>{user.name}</p>
        <p className={styles.username}>{email ?? t('profile')}</p>
      </div>

      <div className={styles.avatarWrap}>
        <ProfileAvatar src={user.avatarUrl} name={user.name} size={40} className={styles.avatar} fallbackClassName={styles.initials} />
      </div>
    </Link>
  )
}
