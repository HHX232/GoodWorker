import { HOME_COOKIE, homeGroup } from '@/shared/lib/homeExperiment'
import { auth } from '../auth'
import { cookies } from 'next/headers'
import { PageActivity } from './PageActivity'
import LandingPage from '@/_pages/PublickPages/LandingPage/LandingPage'
import { parseAudience } from '@/_pages/PublickPages/LandingPage/audience'
import Footer from '@/widgets/Footer/Footer'
import type { Metadata } from 'next'
import { Russo_One } from 'next/font/google'

const landingDisplay = Russo_One({
  weight: '400',
  subsets: ['latin', 'cyrillic'],
  display: 'optional',
  variable: '--font-landing-display',
})

export const metadata: Metadata = {
  title: { absolute: 'Репетиторы онлайн и платформа для занятий | GoodWorker' },
  description: 'Найдите репетитора для онлайн-занятий или проводите уроки сами. Видеозвонки с интерактивной доской, автоматические конспекты и облачное хранилище материалов.',
  // ?isForTeacher и пр. — рекламные варианты той же страницы, не дубли для поиска
  alternates: { canonical: '/' },
}

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const jar = await cookies()
  const preview = process.env.NODE_ENV === 'development' && params.variant === 'b'
  const assignedB = homeGroup(jar.get(HOME_COOKIE)?.value) === 'b'
  const signedIn = (assignedB || preview) && !!(await auth())?.user?.id
  const taskHome = preview || (assignedB && !signedIn) ? {
    signedIn,
    guestFileUsed: jar.get('lecture-preview-used')?.value === '1',
  } : undefined
  const audience = parseAudience(params)
  return (
    <>
      <PageActivity action="landing" audience={audience} />
      <LandingPage taskHome={taskHome} audience={audience} fontClass={landingDisplay.variable} />
      <Footer prefetch={false} />
    </>
  )
}
