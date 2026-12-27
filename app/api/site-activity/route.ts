import { trackTutorTrial } from '@/shared/lib/tutorMetrics'
import { directEntry } from '@/shared/lib/tutorTrial'
import { validCampaign } from '@/shared/lib/activityCampaign'
import { trackHome } from '@/shared/lib/homeMetrics'
import { activityLabels } from '@/shared/lib/activityLabels'
import { auth } from '../../../auth'
import { recordSiteActivity, SEED_EMAIL } from '@/shared/lib/siteActivity'

export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  const source = request.headers.get('sec-fetch-site')
  // Browsers attest same origin even when a reverse proxy rewrites the request host.
  if (!origin || (source ? source !== 'same-origin' : origin !== new URL(request.url).origin)) {
    return new Response(null, {status: 403})
  }
  const body = await request.json().catch(() => null)
  if (!body || typeof body.action !== 'string' || ['booking', 'signup_student', 'signup_teacher'].includes(body.action) || !Object.prototype.hasOwnProperty.call(activityLabels, body.action)) return new Response(null, {status: 400})
  const session = await auth()
  if (session?.user?.email?.toLowerCase() === SEED_EMAIL) return new Response(null, {status: 204})
  const audience = ['student', 'teacher'].includes(body.audience) ? body.audience : ''
  const campaign = validCampaign(body.campaign)
  if (!session?.user && body.action === 'landing') await trackHome('view', campaign)
  if (body.action === 'catalog') await trackHome('catalog')
  if (!session?.user && (body.action === 'tutor_lesson' || body.action === 'tutor_offer')) {
    const ref = request.headers.get('referer')
    if (ref) {
      const url = new URL(ref, request.url)
      if (url.pathname === '/info-teachers' && directEntry(url.searchParams)) {
        await trackTutorTrial('view', body.action.slice(6))
      }
    }
  }
  const recorded = await recordSiteActivity(body.action, session?.user?.id ?? null, audience, campaign)
  return new Response(null, {status: recorded ? 204 : 503})
}
