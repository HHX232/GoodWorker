'use client'

import { useEffect, useState } from 'react'
import { flushGoals, YANDEX_METRIKA_ID } from '@/shared/lib/analytics'
import { CookieBanner } from './CookieBanner'
import Script from 'next/script'
import { usePathname } from 'next/navigation'

const GTM_ID = 'GTM-TRVK6CGM'

export default function CookieConsent({ testMode }: { testMode: boolean }) {
  const path = usePathname()
  const [choice, setChoice] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  useEffect(() => {
    if (testMode) return
    function read() {
      try { setChoice(localStorage.getItem('gw-analytics-consent') || 'ask') }
      catch { setChoice('ask') }
    }
    function sync(event: StorageEvent) {
      if (event.key === 'gw-analytics-consent' || event.key === null) {
        if (window.dataLayer && event.newValue !== 'yes') location.reload()
        else read()
      }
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
    try { localStorage.setItem('gw-analytics-consent', value) } catch {}
    if (choice === 'yes' && value === 'no') location.reload()
    else setChoice(value)
  }

  return <>
    {!testMode && (choice === 'ask' || (editing && path === '/cookies')) && <CookieBanner
      theme="home"
      showPolicyLink={path !== '/cookies'}
      choice={choice}
      choose={choose}
    />}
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
