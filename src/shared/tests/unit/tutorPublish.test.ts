import {randomUUID} from 'node:crypto'
import {authLink, returnPath} from '@/shared/lib/authReturn'
import {publishTutorDraft, resumeTutorOffer, saveTutorOffer} from '@/shared/lib/tutorDraft'

Object.defineProperty(crypto, 'randomUUID', {value: randomUUID, configurable: true})

const draft = {title: 'Курс Python', subject: 'Информатика', categoryId: 'cs', group: true, duration: 45, price: 37}
const teacherId = 'teacher'
const post = jest.fn()
const originalFetch = globalThis.fetch

beforeEach(() => {
  sessionStorage.clear()
  globalThis.fetch = post.mockReset()
})

afterEach(() => {
  globalThis.fetch = originalFetch
  jest.restoreAllMocks()
})

function register() {
  const target = saveTutorOffer(draft)!
  const url = new URL(authLink('/register', target), location.origin)
  const callback = new URL(returnPath(url.searchParams.get('callbackUrl')), location.origin)
  expect(callback.pathname).toBe('/teacher-profile')
  expect([...callback.searchParams.keys()]).toEqual(['createService', 'publishOffer'])
  expect(callback.searchParams.get('createService')).toBe('1')
  return callback.searchParams.get('publishOffer')!
}

function created(id: string) {
  return {ok: true, json: async () => ({service: {id, teacherId}})}
}

test('registration keeps offer fields private and publishes once on profile mount', async () => {
  const id = register()
  expect(post).not.toHaveBeenCalled()
  post.mockResolvedValue(created(id))
  const results = await Promise.all([resumeTutorOffer(id, teacherId), resumeTutorOffer(id, teacherId)])
  expect(results).toEqual([{id, teacherId}, {id, teacherId}])
  expect(await resumeTutorOffer(id, teacherId)).toBeUndefined()
  expect(post).toHaveBeenCalledTimes(1)
  const [url, options] = post.mock.calls[0]
  expect(url).toBe('/api/services')
  expect(options.method).toBe('POST')
  expect(options.headers).toMatchObject({'Idempotency-Key': id, 'X-Expected-Teacher': teacherId})
  expect(JSON.parse(options.body)).toMatchObject({
    title: draft.title, categoryId: draft.categoryId, isGroup: true, price: 37, currency: 'BYN', duration: 45,
  })
  expect(JSON.parse(options.body)).not.toHaveProperty('description')
  expect(sessionStorage.length).toBe(0)
})

test('lost response keeps the draft bound to the same teacher and request', async () => {
  const id = register()
  post.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(created(id))
  await expect(resumeTutorOffer(id, teacherId)).rejects.toThrow()
  expect(await resumeTutorOffer(id, 'other')).toBeUndefined()
  expect(await resumeTutorOffer(id, teacherId)).toEqual({id, teacherId})
  expect(post).toHaveBeenCalledTimes(2)
  expect(post.mock.calls[1]).toEqual(post.mock.calls[0])
})

test('a mismatched response does not consume a pending publication', async () => {
  const id = register()
  post.mockResolvedValue(created('different'))
  await expect(resumeTutorOffer(id, teacherId)).rejects.toThrow()
  expect(sessionStorage.length).toBe(1)
})

test('expired, malformed or missing offers cannot trigger publication', async () => {
  expect(saveTutorOffer({...draft, title: ' '})).toBeUndefined()
  expect(await resumeTutorOffer('missing', teacherId)).toBeUndefined()
  const corrupt = register()
  sessionStorage.setItem(sessionStorage.key(0)!, '{')
  expect(await resumeTutorOffer(corrupt, teacherId)).toBeUndefined()
  const id = register()
  jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 30 * 60_000)
  expect(await resumeTutorOffer(id, teacherId)).toBeUndefined()
  expect(post).not.toHaveBeenCalled()
  expect(sessionStorage.length).toBe(0)
})

test('a signed-in teacher publishes directly with the selected category', async () => {
  post.mockResolvedValue(created('direct'))
  await publishTutorDraft({...draft, categoryId: 'math'}, 'direct', teacherId)
  const body = JSON.parse(post.mock.calls[0][1].body)
  expect(body.categoryId).toBe('math')
  expect(body.description).toBeUndefined()
  expect(sessionStorage.length).toBe(0)
})

test.each(['', ' ', ' cs'])('a draft without a valid category ID (%j) cannot publish', async categoryId => {
  const invalid = {...draft, categoryId}
  expect(saveTutorOffer(invalid)).toBeUndefined()
  await expect(publishTutorDraft(invalid, randomUUID(), teacherId)).rejects.toThrow()
  const id = register()
  sessionStorage.setItem(sessionStorage.key(0)!, JSON.stringify({draft: invalid, createdAt: Date.now()}))
  expect(await resumeTutorOffer(id, teacherId)).toBeUndefined()
  expect(sessionStorage.length).toBe(0)
  expect(post).not.toHaveBeenCalled()
})

test('direct publication requires a known teacher', async () => {
  await expect(publishTutorDraft(draft, randomUUID(), undefined)).rejects.toThrow()
  expect(post).not.toHaveBeenCalled()
})
