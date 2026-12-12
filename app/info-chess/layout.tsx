import {InfoSeo, infoMetadata} from '@/shared/lib/seo/InfoSeo'
import { Forum, Onest } from 'next/font/google'
import localFont from 'next/font/local'

// Forum — антиквенные заголовки, Onest — текст, JetBrains Mono — только часы и запись ходов; все с кириллицей.
const forum = Forum({ subsets: ['latin', 'cyrillic'], weight: '400', variable: '--font-forum', display: 'swap' })
const onest = Onest({ subsets: ['latin', 'cyrillic'], weight: 'variable', variable: '--font-onest', display: 'swap' })
const mono = localFont({ src: '../../src/shared/fonts/jetbrains-mono/JetBrainsMono.ttf', weight: '100 800', variable: '--font-jbmono', display: 'swap' })

export const generateMetadata = () => infoMetadata('chess')

export default function ChessInfoLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${forum.variable} ${onest.variable} ${mono.variable}`}>{children}<InfoSeo tool="chess" /></div>
}
