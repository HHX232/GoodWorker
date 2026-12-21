import { currentCampaign } from './activityCampaign'

export function sendSiteActivity(action: string, audience?: string | null) {
  void fetch('/api/site-activity', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    body: JSON.stringify({ action, audience, campaign: currentCampaign() }),
  }).catch(() => {})
}
