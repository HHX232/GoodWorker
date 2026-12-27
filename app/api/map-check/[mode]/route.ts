import { metrikaScript, YANDEX_METRIKA_ID } from '@/shared/lib/analytics'
import { analyticsTestMode } from '@/shared/lib/analyticsMode'

export function GET(request: Request) {
  const mode = new URL(request.url).pathname.split('/').pop()
  if (!analyticsTestMode() || !mode || !['basic', 'spa', 'history', 'gtm'].includes(mode)) {
    return new Response(null, {status: 404})
  }

  const basic = metrikaScript.slice(0, metrikaScript.indexOf('\nym(')) +
    `ym(${YANDEX_METRIKA_ID},'init',{ssr:true,clickmap:true,webvisor:true,trackLinks:true,accurateTrackBounce:true,ecommerce:"dataLayer",url:location.href,referrer:document.referrer});`

  return new Response(`<!doctype html><html lang="ru"><meta charset="utf-8">
<title>GoodWorker · Проверка карты</title>
<h1>Проверка карты · ${mode}</h1>
<p><a href="/">Главная</a> · <a href="/teachers">Репетиторы</a></p>
<p id="status">Ожидание запуска</p>
<script>
if (window.parent !== window && document.referrer && new URL(document.referrer).hostname === 'metrika.yandex.ru') {
  const statusEl = document.getElementById('status')
  const note = text => statusEl.append(' · '+text+' '+Math.round(performance.now())+'ms')
  window.addEventListener('load',()=>note('load'))
  window.addEventListener('error',()=>note('error'))
  let count = 0
  window.addEventListener('message',e=>{
    if(e.source === parent && [1,2,5,10,20,40].includes(++count)) note("parent"+count)
  });
  ${mode === 'basic' ? basic : metrikaScript}
  ym(${YANDEX_METRIKA_ID},'getClientID',()=>note('ready'))
  ${mode === 'history' ? "setTimeout(()=>{history.replaceState({},'',location.href);note('replace')},1500)" : ''}
  ${mode === 'gtm' ? `window.dataLayer = window.dataLayer || []
  window.dataLayer.push({'gtm.start':Date.now(), event:'gtm.js'})
  const tag = document.createElement('script')
  tag.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-TRVK6CGM'
  tag.onload=()=>note('gtm')
  document.head.appendChild(tag)` : ''}
}
</script></html>`, {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}})
}
