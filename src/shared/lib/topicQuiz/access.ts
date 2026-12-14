import {createHash} from 'node:crypto'
import type {NextRequest} from 'next/server'
import {getLectureUser} from '@/shared/lib/lecture/access'
import {prisma} from '@/shared/prisma/prisma'
import type {Question, Test, Level} from './model'

export const guestCookie = 'gw-topic-guest'
export const usedCookie = 'gw-topic-used'
export const cookieOpts = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: 365 * 86400
} as const
export const hash = (s: string) => createHash('sha256').update(s).digest('hex')
export const outdated = () => new Date(Date.now() - 20 * 60_000)
export const guestAge = () => new Date(Date.now() - 86400_000)
export const fail = (status: number, error: string) => Response.json({error}, {status})
export const crossSite = (req: NextRequest) =>
  !!req.headers.get('sec-fetch-site') && req.headers.get('sec-fetch-site') !== 'same-origin'

export async function authorized(req: NextRequest, id: string) {
  if (!/^[a-f0-9-]{36}$/.test(id)) return
  const user = await getLectureUser()
  const token = req.cookies.get(guestCookie)?.value
  if (!user && !token) return
  const row = await prisma.topicQuiz.findUnique({where: {id}})
  if (!row) return
  if (row.ownerId) {
    if (row.ownerId !== user?.id || row.ownerRole !== user.role) return
  } else if (!token || row.guestHash !== hash(token) || row.createdAt < guestAge()) return
  const test: Test | undefined =
    row.stage === 'ready' && row.subject && row.questions
      ? {
          topic: row.topic,
          subject: row.subject,
          level: row.level as Level,
          questions: row.questions as unknown as Question[]
        }
      : undefined
  return {row, user, test}
}
