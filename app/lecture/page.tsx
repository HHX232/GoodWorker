import { cookies } from 'next/headers'
import { getTranslations } from 'next-intl/server'
import type { Metadata } from 'next'
import { auth } from '../../auth'
import { LectureHome } from '@/widgets/Lecture/LectureHome/LectureHome'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('lecture')
  return { title: t('pageTitle') }
}

export default async function LecturePage() {
  const session = await auth()
  const guestFileUsed = !session && (await cookies()).get('lecture-preview-used')?.value === '1'
  return <LectureHome guestFileUsed={guestFileUsed} userId={session?.user?.id ?? null} />
}
