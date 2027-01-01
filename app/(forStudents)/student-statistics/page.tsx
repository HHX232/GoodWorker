import {redirect} from 'next/navigation'
import {getTranslations} from 'next-intl/server'
import {auth} from '../../../auth'
import {StudentStatsPage} from '@/widgets/Dashboard/StudentStatsModal/StudentStatsModal'

export async function generateMetadata() {
  const t = await getTranslations('studentStats')
  return {title: t('title')}
}

export default async function Page() {
  const session = await auth()
  if (!session?.user?.id) redirect('/login')
  if (session.user.role !== 'STUDENT') redirect('/teacher-profile')
  return <StudentStatsPage />
}
