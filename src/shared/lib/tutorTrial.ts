export const TRIAL_COOKIE = 'gw-tutor-direct-v1'
export const CAMPAIGN = '717962537'

export function trialGroup(id = '') {
  return /^(offer|lesson)\.[0-9a-f]{32}$/.exec(id)?.[1]
}

export function directEntry(params: URLSearchParams) {
  return params.get('utm_campaign') === CAMPAIGN &&
    /^tools_\d{1,15}_\d{1,22}$/.test(params.get('utm_content') ?? '') &&
    !params.has('variant') && !params.has('_ym_debug')
}

export function interval(success: number, n: number) {
  const z = 1.96
  const p = success / n
  const center = p + z*z/(2*n)
  const half = z*Math.sqrt((p*(1-p)+z*z/(4*n))/n)
  return [Math.max(0,(center-half)/(1+z*z/n)),Math.min(1,(center+half)/(1+z*z/n))]
}
