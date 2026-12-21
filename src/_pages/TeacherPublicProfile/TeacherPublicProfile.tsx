'use client'

import { sendSiteActivity } from '@/shared/lib/sendSiteActivity'
import { reachGoal } from '@/shared/lib/analytics'

import { DashboardCenter } from '@/widgets/Dashboard/DashboardCenter/DashboardCenter'
import { PublicReviewsSidebar } from '@/widgets/Dashboard/PublicReviewsSidebar/PublicReviewsSidebar'
import { PublicTeacherPanel } from '@/widgets/Dashboard/PublicTeacherPanel/PublicTeacherPanel'
import { ChessTutorBlock } from '@/widgets/Chess/Tutor/ChessTutorBlock'
import { ProfileSubNav } from '@/shared/ui/ProfileSubNav/ProfileSubNav'
import { useCallback, useEffect, useRef, useState } from 'react'
import styles from './TeacherPublicProfile.module.scss'

interface CategoryTranslation {
  langCode: string
  name: string
}

interface Category {
  id: string
  slug: string
  translations: CategoryTranslation[]
}

interface Props {
  teacherId: string
  name: string
  avatarUrl: string | null
  isVip: boolean
  createdAt: string
  studentCount: number
  postCount: number
  callCount: number
  totalHours: number
  categories: Category[]
  locale?: string
  bio?: string | null
  coverPhotoUrl?: string | null
  socialLinks?: Record<string, string> | null
  experiences?: { id: string; title: string; organization: string | null; yearFrom: number; yearTo: number | null; description: string | null; verifiedAt: string | null; documentUrls: string[] }[]
  serviceLabels?: string[]
  identityConfirmed?: boolean
}

export function TeacherPublicProfile({
  teacherId, name, avatarUrl, isVip, createdAt,
  studentCount, postCount, callCount, totalHours, categories, locale,
  bio, coverPhotoUrl, socialLinks, experiences, serviceLabels, identityConfirmed,
}: Props) {
  const lastViewed = useRef<string | null>(null)
  useEffect(() => {
    if (lastViewed.current === teacherId) return
    lastViewed.current = teacherId
    sendSiteActivity('tutor_view')
    reachGoal('gw_tutor_profile')
  }, [teacherId])

  useEffect(() => {
    const header = document.querySelector('header') as HTMLElement | null
    if (!header) return
    header.style.marginBottom = '0'
    return () => { header.style.marginBottom = '' }
  }, [])
  const [chessBook, setChessBook] = useState<(() => void) | null>(null)
  const onChessBooking = useCallback((book: (() => void) | null) => setChessBook(() => book), [])

  return (
    <div className={styles.wrapper}>
      <ProfileSubNav />
      <div className={styles.dashboard}>
        <PublicReviewsSidebar teacherId={teacherId} />
        <DashboardCenter statsId={teacherId} studentCount={studentCount} callCount={callCount} totalHours={totalHours} onChessBooking={onChessBooking} />
        <PublicTeacherPanel
          name={name}
          avatarUrl={avatarUrl}
          isVip={isVip}
          createdAt={createdAt}
          studentCount={studentCount}
          postCount={postCount}
          callCount={callCount}
          totalHours={totalHours}
          categories={categories}
          locale={locale}
          bio={bio}
          coverPhotoUrl={coverPhotoUrl}
          socialLinks={socialLinks}
          experiences={experiences}
          serviceLabels={serviceLabels}
          identityConfirmed={identityConfirmed}
        >
          {categories.some(c => c.slug === 'chess') && <ChessTutorBlock teacherId={teacherId} onBook={chessBook} />}
        </PublicTeacherPanel>
      </div>
    </div>
  )
}
