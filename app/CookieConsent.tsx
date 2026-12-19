'use client'

import { useEffect, useState } from 'react'
import { flushGoals, YANDEX_METRIKA_ID } from '@/shared/lib/analytics'
import { CookieBanner } from './CookieBanner'
import Script from 'next/script'
import { usePathname } from 'next/navigation'

const GTM_ID = 'GTM-TRVK6CGM'

const CLARITY_KEY = 'gw-clarity-consent'
const ANALYTICS_KEY = 'gw-analytics-consent'

function revokeClarity() {
  const { clarity } = window as Window & { clarity?: (method: string, value: object) => void }
  clarity?.('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' })
}

export default function CookieConsent({ testMode }: { testMode: boolean }) {
  const path = usePathname()
  const [choice, setChoice] = useState<string | null>(null)
  const [clarityChoice, setClarityChoice] = useState<string | null>(null)
  const landing = path === '/' || path === '/lecture' || path === '/teachers' || path.startsWith('/teachers/')
  const [editing, setEditing] = useState(false)
  useEffect(() => {
    function read() {
      try {
        setChoice(localStorage.getItem(ANALYTICS_KEY) || 'ask')
        setClarityChoice(localStorage.getItem(CLARITY_KEY) || 'ask')
      } catch {
        setChoice('ask')
        setClarityChoice('ask')
      }
    }
    function sync(event: StorageEvent) {
      if (event.key !== CLARITY_KEY && event.key !== ANALYTICS_KEY && event.key !== null) return
      if (event.newValue !== 'yes' && (('clarity' in window) || (!testMode && window.dataLayer))) {
        revokeClarity()
        location.reload()
      } else read()
    }
    read()
    const openSettings = () => setEditing(true)
    window.addEventListener('gw-open-cookie-settings', openSettings)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('gw-open-cookie-settings', openSettings)
    }
  }, [testMode])

  function choose(value: string) {
    setEditing(false)
    try {
      localStorage.setItem(CLARITY_KEY, value)
      if (!testMode) localStorage.setItem(ANALYTICS_KEY, value)
    } catch {}
    if (value === 'no' && (clarityChoice === 'yes' || (!testMode && choice === 'yes'))) {
      revokeClarity()
      location.reload()
    } else {
      setClarityChoice(value)
      if (!testMode) setChoice(value)
    }
  }

  const ask = (!testMode && choice === 'ask') ||
    (landing && clarityChoice === 'ask' && (testMode || choice === 'yes'))
  return <>
    {(ask || (editing && path === '/cookies')) && <CookieBanner
      testMode={testMode}
      theme="home"
      showPolicyLink={path !== '/cookies'}
      choice={testMode ? clarityChoice : choice}
      choose={choose}
    />}
    {landing && clarityChoice === 'yes' && (testMode || choice === 'yes') && (
      <Script id="gw-clarity" strategy="afterInteractive">{`
        (function(w,d){
          if (w.location.hostname !== 'goodworker.online' && w.location.hostname !== 'www.goodworker.online') return;
          if (w.clarity) return;
          w.clarity=function(){(w.clarity.q=w.clarity.q||[]).push(arguments)};
          w.clarity('consentv2',{ad_Storage:'denied',analytics_Storage:'granted'});
          var s=d.createElement('script');
          s.async=true;
          s.src='https://www.clarity.ms/tag/zvmhx6wh2o';
          d.head.appendChild(s);
        })(window,document);
      `}</Script>
    )}
    {(testMode || choice === 'yes') && <>
        <Script
          id="gtm-script"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${GTM_ID}');`
          }}
        />

        {/* Yandex.Metrika counter */}
        <Script
          id="yandex-metrika"
          onReady={flushGoals}
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(m,e,t,r,i,k,a){
    m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
    m[i].l=1*new Date();
    for (var j = 0; j < document.scripts.length; j++) {if (document.scripts[j].src === r) { return; }}
    k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)
})(window, document,'script','https://mc.yandex.ru/metrika/tag.js?id=${YANDEX_METRIKA_ID}', 'ym');

ym(${YANDEX_METRIKA_ID}, 'init', {ssr:true, webvisor:true, clickmap:true, ecommerce:"dataLayer", referrer: document.referrer, url: location.href, accurateTrackBounce:true, trackLinks:true});`
          }}
        />

    </>}
  </>
}
