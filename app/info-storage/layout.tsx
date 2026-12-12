import {InfoSeo, infoMetadata} from '@/shared/lib/seo/InfoSeo'
import { Caveat, Manrope } from 'next/font/google'

// Manrope — основной шрифт страницы, Caveat — рукописная подпись в hero; оба с кириллицей.
const manrope = Manrope({ subsets: ['latin', 'cyrillic'], weight: ['400', '500', '600', '700', '800'], variable: '--font-manrope', display: 'swap' })
const caveat = Caveat({ subsets: ['latin', 'cyrillic'], weight: ['600'], variable: '--font-caveat', display: 'swap' })

export const generateMetadata = () => infoMetadata('storage')

export default function StorageInfoLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${manrope.variable} ${caveat.variable}`}>{children}<InfoSeo tool="storage" /></div>
}
