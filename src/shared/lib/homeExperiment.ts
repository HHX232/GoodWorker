// Explicit previews must survive navigation without changing the experiment cohort.
export const HOME_PREVIEW_COOKIE = 'gw-home-preview'
export const HOME_AUDIENCE_COOKIE = 'gw-home-audience'
export const HOME_COOKIE = 'gw-home-v1'

export function homePreview(value: string | string[] | undefined) {
  return value === 'a' || value === 'b' || value === 'c' ? value : undefined
}

function percent(raw?: string) {
  const value = Number(raw)
  return Number.isInteger(value) && value >= 0 && value <= 100 ? value : 0
}

export function homeSplit() {
  const b = percent(process.env.HOME_B_PERCENT)
  const c = Math.min(100 - b, percent(process.env.HOME_C_PERCENT))
  return {a: 100 - b - c, b, c}
}

export function homeEnabled() {
  return homeSplit().a !== 100
}

export function homeGroup(value?: string) {
  if (!value || !/^[abc]\.[0-9a-f]{32}$/.test(value)) return
  const group = value[0] as 'a' | 'b' | 'c'
  if (homeEnabled() && homeSplit()[group]) return group
}

export function assignHome() {
  const id = crypto.randomUUID().replaceAll('-', '')
  const sample = Number.parseInt(id.slice(0, 8), 16) / 2 ** 32 * 100
  const {b, c} = homeSplit()
  return (sample < b ? 'b.' : sample < b + c ? 'c.' : 'a.') + id
}
