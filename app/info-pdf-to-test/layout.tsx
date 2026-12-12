import {InfoSeo, infoMetadata} from '@/shared/lib/seo/InfoSeo'
import { Archivo, Bodoni_Moda } from 'next/font/google'
import Footer from '@/widgets/Footer/Footer'

// Neither family ships Cyrillic glyphs on Google Fonts — ru/other Cyrillic text falls back to the
// web-safe stack in the page CSS (Georgia / Helvetica), matching the prototype's fallback design.
const archivo = Archivo({ subsets: ['latin', 'latin-ext'], weight: ['400', '500', '600', '700'], variable: '--font-archivo', display: 'swap' })
const bodoni = Bodoni_Moda({ subsets: ['latin', 'latin-ext'], weight: ['400', '500', '700', '900'], style: ['normal', 'italic'], variable: '--font-bodoni', display: 'swap' })

export const generateMetadata = () => infoMetadata('pdf-to-test')

export default function PdfInfoLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className={`${archivo.variable} ${bodoni.variable}`} style={{ isolation: 'isolate' }}>{children}</div>
      <InfoSeo tool="pdf-to-test" />
      <Footer />
    </>
  )
}
