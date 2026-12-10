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
  title: 'GoodWorker — платформа для учителей и студентов',
  description: 'Визуальный конструктор уроков, авто-транскрипция звонков, общая лента постов и календарь занятий',
  // ?isForTeacher и пр. — рекламные варианты той же страницы, не дубли для поиска
  alternates: { canonical: '/' },
}

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const audience = parseAudience(await searchParams)
  return (
    <>
      <PageActivity action="landing" audience={audience} />
      <LandingPage audience={audience} fontClass={landingDisplay.variable} />
      <Footer prefetch={false} />
    </>
  )
}
