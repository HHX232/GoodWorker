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

test.each(['lesson','offer'])('ad variant %s overrides previous assignment', variant => {
  const req = request(TUTOR_PATH, variant === 'offer' ? 'lesson' : 'offer')
  req.nextUrl.searchParams.set('variant', variant)
  const response = tutorRouting(req, true)!
  expect(response.cookies.get(TUTOR_COOKIE)?.value).toBe(variant)
  expect(response.headers.get('x-middleware-request-cookie')).toContain(TUTOR_COOKIE + '=' + variant)
})

test.each([0.1,0.8])('Direct assigns once, independently of previous preview (%s)', sample => {
  const ad = () => new NextRequest('https://example.org/info-teachers?utm_campaign=717962537&utm_content=tools_5850543594_1930696908902687027')
  const req = ad()
  const group = sample < 0.5 ? 'offer' : 'lesson'
  const other = group === 'offer' ? 'lesson' : 'offer'
  req.cookies.set(TUTOR_COOKIE,other)
  jest.spyOn(Math,'random').mockReturnValue(sample)
  const id = tutorRouting(req,true)!.cookies.get('gw-tutor-direct-v1')!.value
  expect(id.split('.')[0]).toBe(group)
  expect(req.cookies.get(TUTOR_COOKIE)?.value).toBe(group)
  const repeat = ad()
  repeat.cookies.set('gw-tutor-direct-v1',id)
  jest.mocked(Math.random).mockReturnValue(1-sample)
  expect(tutorRouting(repeat,true)!.cookies.has('gw-tutor-direct-v1')).toBe(false)
  expect(repeat.cookies.get(TUTOR_COOKIE)?.value).toBe(group)
})

test.each(['&variant=offer','&_ym_debug=1'])('exclude previews %s', extra => {
  const req = new NextRequest('https://example.org/info-teachers?utm_campaign=717962537&utm_content=tools_5850543594_1930696908902687027'+extra)
  expect(tutorRouting(req,true)!.cookies.has('gw-tutor-direct-v1')).toBe(false)
})
