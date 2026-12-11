import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { Forum, Onest } from 'next/font/google'
import localFont from 'next/font/local'

// Forum — антиквенные заголовки, Onest — текст, JetBrains Mono — только часы и запись ходов; все с кириллицей.
const forum = Forum({ subsets: ['latin', 'cyrillic'], weight: '400', variable: '--font-forum', display: 'swap' })
const onest = Onest({ subsets: ['latin', 'cyrillic'], weight: 'variable', variable: '--font-onest', display: 'swap' })
const mono = localFont({ src: '../../src/shared/fonts/jetbrains-mono/JetBrainsMono.ttf', weight: '100 800', variable: '--font-jbmono', display: 'swap' })

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('chess.landing')
  const title = t('meta_title')
  const description = t('meta_description')
  return {
    title: { absolute: title }, // the site template would append "| GoodWorker"
    description,
    openGraph: { title, description, url: '/info-chess', type: 'website', siteName: 'GoodChess' },
  }
}

export default function ChessInfoLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${forum.variable} ${onest.variable} ${mono.variable}`}>{children}</div>
}
