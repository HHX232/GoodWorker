import { directEntry, TRIAL_COOKIE, trialGroup } from './tutorTrial'
import { NextResponse, type NextRequest } from 'next/server'

export const TUTOR_COOKIE = 'gw-tutor-v1'
export const TUTOR_PATH = '/info-teachers'

export function tutorGroup(value?: string) {
  return value === 'offer' || value === 'lesson' ? value : undefined
}

export function tutorRouting(req: NextRequest, production = process.env.NODE_ENV === 'production') {
  const { pathname } = req.nextUrl
  if (production && (pathname === TUTOR_PATH + '/lesson' || pathname === TUTOR_PATH + '/offer')) {
    const url = req.nextUrl.clone()
    url.pathname = TUTOR_PATH
    const response = NextResponse.redirect(url)
    response.headers.set('Cache-Control', 'private, no-store')
    return response
  }
  if (pathname !== TUTOR_PATH) return

  // Crawlers and link previews see the default offer without entering the experiment.
  if (/bot|crawler|spider|preview|facebookexternalhit|whatsapp|lighthouse/i.test(req.headers.get('user-agent') ?? '')) {
    req.cookies.delete(TUTOR_COOKIE)
    return NextResponse.next({ request: { headers: req.headers } })
  }

  const saved = tutorGroup(req.cookies.get(TUTOR_COOKIE)?.value)
  const forced = tutorGroup(req.nextUrl.searchParams.get('variant') ?? undefined)
  const assigned = trialGroup(req.cookies.get(TRIAL_COOKIE)?.value)
  const enroll = !assigned && directEntry(req.nextUrl.searchParams) &&
    req.method === 'GET' && !req.headers.has('next-router-prefetch') && req.headers.get('purpose') !== 'prefetch'
  const group = forced ?? assigned ?? (enroll ? undefined : saved) ?? (Math.random() < 0.5 ? 'offer' : 'lesson')
  // Render the same group on the first request that we persist for subsequent visits.
  if (group !== saved) req.cookies.set(TUTOR_COOKIE, group)
  const response = NextResponse.next({ request: { headers: req.headers } })
  if (enroll) response.cookies.set(TRIAL_COOKIE, group + '.' + crypto.randomUUID().replaceAll('-', ''), {
    path: '/', httpOnly: true, sameSite: 'lax', secure: production, maxAge: 30 * 86400
  })
  if (group !== saved) response.cookies.set(TUTOR_COOKIE, group, {
    path: TUTOR_PATH, httpOnly: true, sameSite: 'lax', secure: production, maxAge: 30 * 86400
  })
  response.headers.set('Cache-Control', 'private, no-store')
  return response
}
