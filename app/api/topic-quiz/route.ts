import {after, NextRequest, NextResponse} from 'next/server'
import {randomBytes} from 'node:crypto'
import {prisma} from '@/shared/prisma/prisma'
import {getLectureUser} from '@/shared/lib/lecture/access'
import {getIp, checkRateLimit} from '@/shared/api/rate-limit'
import {trackHome} from '@/shared/lib/homeMetrics'
import {hasAIProvider} from '@/lib/openrouter'
import {config} from '@/shared/lib/topicQuiz/model'
import {generateQuiz} from '@/shared/lib/topicQuiz/generate'
import {
  guestCookie,
  usedCookie,
  cookieOpts,
  fail,
  hash,
  outdated,
  guestAge,
  crossSite
} from '@/shared/lib/topicQuiz/access'

export const maxDuration = 800
export async function POST(req: NextRequest) {
  if (crossSite(req) || !req.headers.get('content-type')?.startsWith('application/json')) return fail(403, 'ORIGIN')
  if (Number(req.headers.get('content-length')) > 4096) return fail(400, 'INPUT')
  const user = await getLectureUser()
  const token = req.cookies.get(guestCookie)?.value || randomBytes(32).toString('hex')
  const guestHash = user ? null : hash(token)
  const register = () => fail(401, 'REGISTER')
  if (guestHash) {
    if (req.cookies.has(usedCookie)) return register()
    const prior = await prisma.topicQuiz.findFirst({
      where: {
        guestHash,
        OR: [{stage: 'ready'}, {stage: {in: ['plan', 'draft', 'check']}, updatedAt: {gte: outdated()}}]
      },
      select: {stage: true, id: true}
    })
    if (prior) return prior.stage === 'ready' ? register() : Response.json({id: prior.id})
  }
  const input = config(await req.json().catch(() => null))
  if (!input) return fail(400, 'INPUT')
  if (!hasAIProvider()) return fail(503, 'SERVICE')
  const ip = hash(getIp(req))
  if (!(await checkRateLimit('topic-rate:' + (user?.id ?? ip), {windowMs: 15 * 60_000, max: user ? 10 : 5})))
    return fail(429, 'WAIT')
  let reservation: string | undefined
  if (!user) {
    // Serialize anonymous first attempts, including two concurrent tabs with no cookie yet.
    const key = 'topic-trial:' + ip
    await prisma.rateLimit.deleteMany({where: {key, resetAt: {lt: new Date()}}})
    try {
      const lock = await prisma.rateLimit.create({data: {key, resetAt: new Date(Date.now() + 20 * 60_000)}})
      reservation = lock.id
    } catch (e) {
      if (e && typeof e === 'object' && 'code' in e && e.code === 'P2002') return register()
      throw e
    }
  }
  const release = async () => {
    if (reservation) await prisma.rateLimit.deleteMany({where: {id: reservation}})
  }
  const job = await prisma.topicQuiz
    .create({data: {...input, ownerId: user?.id, ownerRole: user?.role, guestHash}, select: {id: true}})
    .catch(async (e) => {
      await release()
      throw e
    })
  const where = {id: job.id}
  after(async () => {
    let result
    try {
      result = await generateQuiz(input, async (stage) => {
        await prisma.topicQuiz.update({where, data: {stage}})
      })
      await prisma.topicQuiz.update({where, data: {...result, stage: 'ready'}})
    } catch (e) {
      const missing = e instanceof Error && e.message === 'NO_PROGRAM'
      if (!missing) console.error('[topic-quiz] generation failed', job.id, e instanceof Error ? e.name : 'unknown')
      await release()
      await prisma.topicQuiz.update({where, data: {stage: missing ? 'missing' : 'failed'}})
      return
    }
    await trackHome('topic')
    if (user) {
      const {fileQuiz} = await import('@/shared/lib/topicQuiz/filing')
      await fileQuiz(job.id, {...input, ...result}, user)
    }
    await prisma.topicQuiz.deleteMany({where: {ownerId: null, createdAt: {lt: guestAge()}}})
  })
  const response = NextResponse.json(job, {status: 202})
  if (!user) response.cookies.set(guestCookie, token, cookieOpts)
  return response
}
