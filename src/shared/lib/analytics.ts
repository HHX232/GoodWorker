declare global {
  interface Window {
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
