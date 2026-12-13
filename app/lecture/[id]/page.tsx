import { getTranslations } from 'next-intl/server'
import type { Metadata } from 'next'
import { auth } from '../../../auth'
import { LectureWorkspaceLoader } from '@/widgets/Lecture/LectureWorkspace/LectureWorkspaceLoader'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('lecture')
  return { title: t('pageTitle') }
}

export default async function LectureWorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  const { id } = await params
  return <LectureWorkspaceLoader lectureId={id} signedIn={!!session?.user?.id} />
}
