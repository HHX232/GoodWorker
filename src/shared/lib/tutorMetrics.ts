import { cookies } from 'next/headers'
import { TRIAL_COOKIE, trialGroup } from './tutorTrial'
import { recordSiteActivity } from './siteActivity'

export async function trackTutorTrial(event: 'view' | 'email' | 'telegram' | 'yandex', variant?: string) {
  try {
    const id = (await cookies()).get(TRIAL_COOKIE)?.value
    const group = trialGroup(id)
    if (!group || (event === 'view' && group !== variant)) return
    await recordSiteActivity('tab1_' + event, null, id)
  } catch {
    // Registration must work even when metrics are unavailable.
  }
}
