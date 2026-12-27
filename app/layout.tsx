import {SITE_URL} from '@/shared/lib/seo/siteUrl'
import { SiteVisit } from './SiteVisit'
import DefaultProvider from '@/app/providers/DefaultProvider'
import { LazyClientWidgets } from '@/app/providers/LazyClientWidgets'
import { TutorialProvider } from '@/widgets/Tutorial/TutorialContext'
import 'flag-icons/css/flag-icons.min.css'
import '@/shared/scss/_variables.scss'
import '@/shared/scss/config/functions.scss'
import '@/shared/scss/config/keyframes.scss'
import '@/shared/scss/config/mixins.scss'
import '@/shared/scss/config/reset.scss'
import '@/shared/scss/config/root.scss'
import '@/shared/scss/main.scss'
import { TextSelectionProvider } from '@/shared/ui/Providers/TextSelectionProvider/TextSelectionProvider'
import Header from '@/widgets/BaseUI/Header/Header'
import type { Metadata } from 'next'
import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getMessages } from 'next-intl/server'
import { Roboto } from 'next/font/google'
import { analyticsTestMode } from '@/shared/lib/analyticsMode'
import Script from 'next/script'
import { metrikaScript } from '@/shared/lib/analytics'
import CookieConsent from './CookieConsent'


const robotoSans = Roboto({
  weight: 'variable',
  subsets: ['latin', 'cyrillic'],
  display: 'optional',
  variable: '--font-main'
})

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    template: '%s | GoodWorker',
    default: 'GoodWorker'
  },
  description: 'Образовательная платформа для репетиторов и студентов',
  icons: {
    icon: [
      { url: '/logos/favicon.ico', sizes: 'any' },
      { url: '/logos/favicon.svg', type: 'image/svg+xml' },
      { url: '/logos/favicon-96x96.png', sizes: '96x96', type: 'image/png' },
    ],
    apple: '/logos/apple-touch-icon.png',
  },
  manifest: '/logos/site.webmanifest',
  other: {
    google: 'notranslate',
  },
}

export default async function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode
}>) {
  const testMode = analyticsTestMode()
  const locale = await getLocale()
  const messages = await getMessages()
  return (
    <html data-analytics-test={testMode || undefined} lang={locale} translate="no">
      <body data-clarity-mask="true" className={`${robotoSans.variable} `}>
        {testMode && <Script id="yandex-metrika" strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: metrikaScript }} />}
        <NextIntlClientProvider messages={messages}>
          <CookieConsent testMode={testMode} />
          <SiteVisit />
          <DefaultProvider>
            <Header />
            <TutorialProvider>
              <LazyClientWidgets />
              <TextSelectionProvider>{children}</TextSelectionProvider>
            </TutorialProvider>
            <div id='modal_portal' />
          </DefaultProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
