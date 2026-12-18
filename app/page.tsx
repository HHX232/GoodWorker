import { HOME_AUDIENCE_COOKIE, HOME_PREVIEW_COOKIE, HOME_COOKIE, homeGroup, homePreview } from '@/shared/lib/homeExperiment'
import { getLocale } from 'next-intl/server'
import { homeSubjects } from '@/shared/lib/seo/teacherSubjects'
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
  const explicit = homePreview(params.variant)
  const preview = explicit ?? homePreview(jar.get(HOME_PREVIEW_COOKIE)?.value)
  const variant = preview ?? homeGroup(jar.get(HOME_COOKIE)?.value)
  const showTasks = variant === 'b' || variant === 'c'
  const signedIn = showTasks && !!(await auth())?.user?.id
  const taskHome = showTasks ? {
    subjects: variant === 'c' ? await homeSubjects(await getLocale()).catch(() => []) : undefined,
    signedIn,
    guestFileUsed: jar.get('lecture-preview-used')?.value === '1',
  } : undefined
  const previous = explicit ? undefined : jar.get(HOME_AUDIENCE_COOKIE)?.value
  const audience = parseAudience(params) ?? (previous === 'teacher' || previous === 'student' || previous === 'newUser' ? previous : null)
  return (
    <>
      {!preview && <PageActivity action="landing" audience={audience} />}
      <LandingPage taskHome={taskHome} audience={audience} fontClass={landingDisplay.variable} />
      <Footer prefetch={false} />
    </>
  )
}
