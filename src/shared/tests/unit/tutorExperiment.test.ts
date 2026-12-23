/** @jest-environment node */
import { NextRequest } from 'next/server'
import { TUTOR_COOKIE, TUTOR_PATH, tutorRouting } from '@/shared/lib/tutorExperiment'

function request(path = TUTOR_PATH, cookie?: string) {
  const req = new NextRequest('https://example.org' + path + '?utm_source=social&utm_campaign=teachers')
  if (cookie) req.cookies.set(TUTOR_COOKIE, cookie)
  return req
}

afterEach(() => { jest.restoreAllMocks() })

test.each([[0.49999, 'offer'], [0.5, 'lesson']] as const)('splits at 50%% and keeps the first result for %s', (sample, group) => {
  const req = request()
  jest.spyOn(Math, 'random').mockReturnValue(sample)
  const response = tutorRouting(req, true)!
  expect(response.cookies.get(TUTOR_COOKIE)).toMatchObject({
    value: group, httpOnly: true, secure: true, sameSite: 'lax', path: TUTOR_PATH
  })
  expect(response.headers.get('x-middleware-request-cookie')).toContain(TUTOR_COOKIE + '=' + group)
  expect(response.headers.get('Cache-Control')).toBe('private, no-store')
  jest.mocked(Math.random).mockReturnValue(sample < 0.5 ? 0.9 : 0)
  const repeat = request(TUTOR_PATH, group)
  const returning = tutorRouting(repeat, true)!
  expect(returning.cookies.has(TUTOR_COOKIE)).toBe(false)
  expect(repeat.cookies.get(TUTOR_COOKIE)?.value).toBe(group)
  expect(returning.headers.get('Cache-Control')).toBe('private, no-store')
})

test.each(['lesson', 'offer'])('canonicalizes /%s only in production with campaign intact', variant => {
  const req = request(TUTOR_PATH + '/' + variant)
  expect(tutorRouting(req, false)).toBeUndefined()
  const response = tutorRouting(req, true)!
  expect(response.status).toBe(307)
  expect(response.headers.get('location')).toBe(request().url)
})

test('leaves the standalone board alone and replaces unknown assignments', () => {
  expect(tutorRouting(request(TUTOR_PATH + '/board'), true)).toBeUndefined()
  const response = tutorRouting(request(TUTOR_PATH, 'other'), false)!
  expect(['lesson', 'offer']).toContain(response.cookies.get(TUTOR_COOKIE)?.value)
})

test.each(['Googlebot', 'YandexBot', 'facebookexternalhit', 'Twitterbot'])('serves the default offer to %s without assigning a group', agent => {
  const req = request(TUTOR_PATH, 'lesson')
  req.headers.set('user-agent', agent)
  const response = tutorRouting(req, true)!
  expect(response.cookies.has(TUTOR_COOKIE)).toBe(false)
  expect(req.cookies.has(TUTOR_COOKIE)).toBe(false)
})
