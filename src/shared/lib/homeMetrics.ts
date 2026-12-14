import { cookies } from 'next/headers'
import { HOME_COOKIE, homeGroup } from './homeExperiment'
import { auth } from '../../../auth'
import { recordSiteActivity, SEED_EMAIL } from './siteActivity'

type Outcome = 'view' | 'catalog' | 'student' | 'teacher' | 'notes' | 'quiz' | 'topic' | 'booking'

export async function trackHome(outcome: Outcome, campaign = '') {
  try {
    const id = (await cookies()).get(HOME_COOKIE)?.value
    if (id && homeGroup(id)) {
      if ((await auth())?.user?.email?.toLowerCase() === SEED_EMAIL) return
      await recordSiteActivity('home1_' + outcome, null, id, campaign)
    }
  } catch {
    // Metrics must never interrupt registration, payment or booking.
  }
}
