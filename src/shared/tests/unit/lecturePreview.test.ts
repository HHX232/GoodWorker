/** @jest-environment node */
import { NextRequest } from 'next/server'
import { POST } from '../../../../app/api/lecture/preview/route'
import { callAIResult, callVisionAIResult } from '@/lib/openrouter'
import { prisma } from '@/shared/prisma/prisma'
import { trackHome } from '@/shared/lib/homeMetrics'

// Jest runs in CommonJS. Use the same parser's UMD distribution here.
jest.mock('marked', () => jest.requireActual('../../../../node_modules/marked/lib/marked.umd.js'))
jest.mock('@/shared/lib/homeMetrics', () => ({trackHome: jest.fn()}))
jest.mock('@/shared/prisma/prisma', () => ({prisma: {rateLimit: {
  deleteMany: jest.fn(), create: jest.fn().mockResolvedValue({id: 'trial'}), update: jest.fn()
}}}))
jest.mock('@/shared/lib/lecture/access', () => ({getLectureUser: async () => null}))
jest.mock('@/shared/lib/wallet/wallet', () => ({InsufficientBalanceError: class extends Error {}}))
jest.mock('@/shared/api/rate-limit', () => ({limits: {ip: async () => true}, getIp: () => 'localhost'}))
jest.mock('@/shared/lib/lecture/stt', () => ({}))
jest.mock('@/shared/lib/lecture/pricing', () => ({}))
jest.mock('@/shared/lib/tutorFiles/extractText', () => ({extractText: (bytes: Buffer) => bytes.toString()}))
jest.mock('@/lib/openrouter', () => ({
  hasAIProvider: () => true, callAIResult: jest.fn(), callVisionAIResult: jest.fn()
}))

const generate = (body: string | Buffer, mime = 'text/plain', topic = false) => POST(new NextRequest('http://localhost/api/lecture/preview', {
  method: 'POST', body: typeof body === 'string' ? body : new Uint8Array(body),
  headers: {'Content-Type': mime, ...(topic ? {'X-Lecture-Input': 'topic'} : {})}
}))
beforeEach(() => {
  jest.clearAllMocks()
  const notes = {content: '## Свет\nЭнергия света', usage: null}
  jest.mocked(callAIResult).mockResolvedValue(notes)
  jest.mocked(callVisionAIResult).mockResolvedValue(notes)
})

test('topic produces an editable draft and consumes one guest preview', async () => {
  const res = await generate('Фотосинтез', 'text/plain', true)
  expect(res.status).toBe(200)
  expect((await res.json()).doc.content[0].type).toBe('heading')
  expect(callAIResult).toHaveBeenCalledTimes(1)
  expect(prisma.rateLimit.update).toHaveBeenCalledTimes(1)
  expect(trackHome).toHaveBeenCalledWith('notes')
})
test('pasted text uses document processing', async () => {
  expect((await generate('Энергия света')).status).toBe(200)
  expect(callAIResult).toHaveBeenCalledTimes(3)
})
test('invalid input never reaches the provider', async () => {
  expect((await generate(' ', 'text/plain', true)).status).toBe(400)
  expect((await generate('wrong', 'image/png')).status).toBe(400)
  expect(callAIResult).not.toHaveBeenCalled()
  expect(callVisionAIResult).not.toHaveBeenCalled()
  expect(prisma.rateLimit.update).not.toHaveBeenCalled()
})
test('unreadable photo releases the trial, readable photo uses vision', async () => {
  const image = Buffer.from('ffd8ff00', 'hex')
  jest.mocked(callVisionAIResult).mockResolvedValueOnce({content: 'NO_TEXT', usage: null})
  expect((await generate(image, 'image/jpeg')).status).toBe(422)
  expect(prisma.rateLimit.deleteMany).toHaveBeenCalledWith({where: {id: 'trial'}})
  expect((await generate(image, 'image/jpeg')).status).toBe(200)
  expect(callVisionAIResult).toHaveBeenCalledTimes(2)
})
