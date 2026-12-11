export function sendSiteActivity(action: string, audience?: string | null) {
  const campaign = new URLSearchParams(location.search).get('utm_campaign')
  void fetch('/api/site-activity', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    body: JSON.stringify({ action, audience, campaign }),
  }).catch(() => {})
}
