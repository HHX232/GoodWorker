// Keep campaign and creative together in SiteActivity.campaign. Never store raw URLs or search terms.
export function validCampaign(value: unknown): string {
  if (value === 'tutor_lesson' || value === 'tutor_offer') return value
  return typeof value === 'string' && /^(?:\d{1,15}|by_(?:notes|tutors)_search_\d{1,15})(?:\|[a-z][a-z0-9_]{0,48}_\d{1,15}_\d{1,22})?(?:\|tutor_(?:offer|lesson))?$/.test(value) ? value : ''
}

export function currentCampaign() {
  const params = new URLSearchParams(location.search)
  const raw = params.get('utm_campaign') ?? ''
  const campaign = raw.includes('|') || raw.startsWith('tutor_') ? '' : validCampaign(raw)
  const base = validCampaign(campaign + '|' + params.get('utm_content')) || campaign
  const variant = document.querySelector('[data-tutor-visit]')?.getAttribute('data-tutor-visit')
  const tag = validCampaign((base ? base + '|' : '') + 'tutor_' + variant) || base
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
