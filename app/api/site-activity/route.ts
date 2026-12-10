import { activityLabels } from '@/shared/lib/activityLabels'
import { auth } from '../../../auth'
import { recordSiteActivity } from '@/shared/lib/siteActivity'

export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  if (!origin || new URL(request.url).host !== new URL(origin).host) return new Response(null, {status: 403})
  const body = await request.json().catch(() => null)
  if (!body || typeof body.action !== 'string' || body.action === 'booking' || !Object.prototype.hasOwnProperty.call(activityLabels, body.action)) return new Response(null, {status: 400})
  const session = await auth()
  const audience = ['student', 'teacher'].includes(body.audience) ? body.audience : ''
  const campaign = typeof body.campaign === 'string' && /^\d{1,15}$/.test(body.campaign) ? body.campaign : ''
  await recordSiteActivity(body.action, session?.user?.id ?? null, audience, campaign)
  return new Response(null, {status: 204})
}
