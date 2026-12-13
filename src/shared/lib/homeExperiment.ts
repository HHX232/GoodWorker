export const HOME_COOKIE = 'gw-home-v1'

export function homePreview(value: string | string[] | undefined) {
  return value === 'a' || value === 'b' ? value : undefined
}

export function homePercent() {
  const value = Number(process.env.HOME_B_PERCENT)
  return Number.isInteger(value) && value >= 0 && value <= 100 ? value : 0
}

export function homeGroup(value?: string) {
  if (!homePercent() || !value || !/^[ab]\.[0-9a-f]{32}$/.test(value)) return
  return value[0] as 'a' | 'b'
}

export function assignHome() {
  const id = crypto.randomUUID().replaceAll('-', '')
  const sample = Number.parseInt(id.slice(0, 8), 16) / 2 ** 32
  return (sample < homePercent() / 100 ? 'b.' : 'a.') + id
}
