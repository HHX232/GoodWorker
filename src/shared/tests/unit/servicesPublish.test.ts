/** @jest-environment node */
import {NextRequest} from 'next/server'
import {POST} from '../../../../app/api/services/route'
import {auth} from '../../../../auth'
import {prisma} from '@/shared/prisma/prisma'
import {enrichServiceWithAI} from '@/lib/postAI'

jest.mock('../../../../auth', () => ({auth: jest.fn()}))
jest.mock('next/headers', () => ({cookies: async () => ({get: () => undefined})}))
jest.mock('@/shared/prisma/prisma', () => ({prisma: {category: {findUnique: jest.fn()}, service: {create: jest.fn(), findUnique: jest.fn()}}}))
jest.mock('@/shared/lib/notifications', () => ({}))
jest.mock('@/shared/lib/notificationTemplates', () => ({}))
jest.mock('@/shared/lib/chat/access', () => ({}))
jest.mock('@/lib/openrouter', () => ({hasAIProvider: () => true}))
jest.mock('@/lib/postAI', () => ({enrichServiceWithAI: jest.fn(async () => {})}))

const id = 'a4bc2218-d905-45da-8ec4-d54cc52e4c4a'
const create = prisma.service.create as jest.Mock
const find = prisma.service.findUnique as jest.Mock
const lookup = prisma.category.findUnique as jest.Mock
const payload = {categoryId: 'english', title: 'IELTS', duration: 60, price: 40, timeFrom: '09:00', timeTo: '21:00'}

function publish(fields = {}, expectedTeacher = 'owner') {
  return POST(new NextRequest('http://localhost/api/services', {
    method: 'POST',
    headers: {'Idempotency-Key': id, 'X-Expected-Teacher': expectedTeacher},
    body: JSON.stringify({...payload, ...fields}),
  }))
}

beforeEach(() => {
  jest.clearAllMocks()
  ;(auth as jest.Mock).mockResolvedValue({user: {id: 'owner', role: 'TEACHER'}})
  lookup.mockResolvedValue({levelNumber: 1})
  create.mockImplementation(async ({data}) => data)
})

test('only the authenticated teacher owns the offer and retries skip duplicate enrichment', async () => {
  const first = await publish({teacherId: 'other'})
  expect(first.status).toBe(201)
  expect(lookup).toHaveBeenCalledWith({where: {id: 'english'}, select: {levelNumber: true}})
  const {service} = await first.json()
  expect(service).toMatchObject({id, teacherId: 'owner', isPersonal: false})
  create.mockRejectedValue({code: 'P2002'})
  find.mockResolvedValue(service)
  const retry = await publish()
  expect(retry.status).toBe(200)
  expect(await retry.json()).toEqual({service})
  expect(enrichServiceWithAI).toHaveBeenCalledTimes(1)
  expect((await publish({price: 99})).status).toBe(409)
  expect((await publish({categoryId: 'math'})).status).toBe(409)
  find.mockResolvedValue({...service, teacherId: 'other'})
  expect((await publish()).status).toBe(409)
})

test('a session change, student, guest or private offer cannot use this handoff', async () => {
  expect((await publish({}, 'other')).status).toBe(403)
  expect((await publish({isPersonal: true})).status).toBe(400)
  ;(auth as jest.Mock).mockResolvedValueOnce({user: {role: 'STUDENT', id: 'owner'}}).mockResolvedValueOnce(null)
  expect((await publish()).status).toBe(401)
  expect((await publish()).status).toBe(401)
  expect(create).not.toHaveBeenCalled()
})

test.each([undefined, null, '', ' ', 1, {}])('rejects invalid subject %j before querying the catalog', async categoryId => {
  expect((await publish({categoryId, description: 'Custom'})).status).toBe(400)
  expect(lookup).not.toHaveBeenCalled()
  expect(create).not.toHaveBeenCalled()
})

test('only top-level subjects from the live catalog can be published', async () => {
  lookup.mockResolvedValueOnce(null).mockResolvedValueOnce({levelNumber: 2})
  expect((await publish({categoryId: 'unknown'})).status).toBe(400)
  expect((await publish({categoryId: 'topic'})).status).toBe(400)
  expect(create).not.toHaveBeenCalled()
})

test('quick publication requires the expected teacher, ordinary services still allow no category', async () => {
  const request = (headers: Record<string, string>, categoryId: string | null) => POST(new NextRequest('http://localhost/api/services', {
    method: 'POST', headers, body: JSON.stringify({...payload, categoryId}),
  }))
  expect((await request({'Idempotency-Key': id}, payload.categoryId)).status).toBe(400)
  const ordinary = await request({}, null)
  expect(ordinary.status).toBe(201)
  expect((await ordinary.json()).service.categoryId).toBeNull()
  expect(lookup).not.toHaveBeenCalled()
  expect(create).toHaveBeenCalledTimes(1)
})
