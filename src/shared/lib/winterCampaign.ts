const start = Date.parse('2026-12-08T00:00:00+03:00')
const creditEnd = Date.parse('2027-01-08T00:00:00+03:00')
const accessEnd = Date.parse('2027-02-08T00:00:00+03:00')

export function winterCreditAvailable(now = new Date()) {
  return +now >= start && +now < creditEnd
}

export function winterAccessAvailable(now = new Date()) {
  return +now >= start && +now < accessEnd
}

export function hasFeatureAccess(account: { isVip: boolean; vipExpiresAt: Date | null } | null, now = new Date()) {
  if (!account) return false
  return winterAccessAvailable(now) || (account.isVip && (!account.vipExpiresAt || account.vipExpiresAt > now))
}

export function winterCreditId(role: 'TEACHER' | 'STUDENT', id: string) {
  return 'winter-2026:' + role + ':' + id
}
