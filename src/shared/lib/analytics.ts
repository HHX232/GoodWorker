declare global {
  interface Window {
    gwMetrikaPage?: string
    dataLayer: Record<string, unknown>[]
  }
}

function analyticsEnabled() {
  return typeof window !== 'undefined' && (
    document.documentElement.dataset.analyticsTest === 'true' || localStorage.getItem('gw-analytics-consent') === 'yes'
  )
}

/** Push a custom event to GTM's dataLayer for a "Пользовательское событие" trigger. Safe to call from anywhere client-side — no-ops if dataLayer isn't there yet. */
export function pushDataLayerEvent(event: string, params: Record<string, unknown> = {}) {
  try {
    if (!analyticsEnabled()) return
    window.dataLayer = window.dataLayer || []
    window.dataLayer.push({ event, ...params })
  } catch {}
}

export const YANDEX_METRIKA_ID = 112380454

type Goal = 'gw_student_registered' | 'gw_teacher_registered' | 'gw_tutor_profile' | 'gw_lesson_booked' | 'gw_notes_created'
type GoalCounter = (id: number, method: 'reachGoal', goal: Goal) => void
const pending: Goal[] = []

export function flushGoals() {
  try {
    if (!analyticsEnabled()) {
      pending.length = 0
      return
    }
    const {ym} = window as Window & {ym?: GoalCounter}
    if (ym) for (const goal of pending.splice(0)) ym(YANDEX_METRIKA_ID, 'reachGoal', goal)
  } catch {
    // A blocked counter must not interrupt signup, booking or file processing.
  }
}

export function reachGoal(goal: Goal) {
  try {
    if (!analyticsEnabled()) return
    pending.push(goal)
    flushGoals()
  } catch {}
}

// Start the first view alongside init, even before React hydrates in test mode.
export const metrikaScript = `(function(m,e,t,r,i,k){
    m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
    m[i].l=1*new Date();
    for (var j = 0; j < document.scripts.length; j++) {if (document.scripts[j].src === r) { return; }}
    function loadTag() {
      k=e.createElement(t);
      k.async=true;
      k.src=r;
      e.head.appendChild(k);
    }
    // In the Metrika viewer, connect once the parent has received the frame load.
    var viewer=m.parent!==m && new URLSearchParams(m.location.search).get('_ym_debug')==='1'
      && e.referrer.indexOf('https://metrika.yandex.ru/')===0;
    if (viewer && e.readyState!=='complete') {
      m.addEventListener('load',function(){m.setTimeout(loadTag,0)}, {once:true});
    } else loadTag();
})(window, document,'script','https://mc.yandex.ru/metrika/tag.js?id=${YANDEX_METRIKA_ID}', 'ym');

ym(${YANDEX_METRIKA_ID}, 'init', {defer:true, webvisor:true, clickmap:true, ecommerce:"dataLayer", accurateTrackBounce:true, trackLinks:true});
window.gwMetrikaPage = location.origin + location.pathname + location.search;
ym(${YANDEX_METRIKA_ID}, 'hit', window.gwMetrikaPage, {referer: document.referrer, title: document.title});`

type PageCounter = (id: number, method: 'hit', url: string, options: { referer: string; title: string }) => void

export function trackMetrikaPage() {
  try {
    const { ym, gwMetrikaPage: previous } = window as Window & { ym?: PageCounter }
    if (!ym || !previous || !analyticsEnabled()) return
    const url = location.origin + location.pathname + location.search
    if (url !== previous) {
      ym(YANDEX_METRIKA_ID, 'hit', url, { referer: previous, title: document.title })
      window.gwMetrikaPage = url
    }
    flushGoals()
  } catch {
    // A blocked counter must not interfere with navigation.
  }
}
