// Keep campaign and creative together in SiteActivity.campaign. Never store raw URLs or search terms.
export function validCampaign(value: unknown): string {
  return typeof value === 'string' && /^(?:\d{1,15}|by_(?:notes|tutors)_search_\d{1,15})(?:\|[a-z][a-z0-9_]{0,48}_\d{1,15}_\d{1,22})?$/.test(value) ? value : ''
}

export function currentCampaign() {
  const params = new URLSearchParams(location.search)
  const campaign = validCampaign(params.get('utm_campaign'))
  const tag = validCampaign(campaign + '|' + params.get('utm_content')) || campaign
  const key = 'gw-ad-visit'
  try {
    const now = Date.now()
    const incoming = params.has('utm_campaign') || params.has('utm_source') || params.has('yclid')
    if (incoming && !tag) {
      sessionStorage.removeItem(key)
      return ''
    }
    const [expires, ...parts] = (sessionStorage.getItem(key) || '').split(':')
    const result = tag || (Number(expires) > now ? validCampaign(parts.join(':')) : '')
    if (result) sessionStorage.setItem(key, (now + 30 * 60_000) + ':' + result)
    return result
  } catch {
    return tag
  }
}
