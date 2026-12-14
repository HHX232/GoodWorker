import {NextRequest, NextResponse} from 'next/server'
import {prisma} from '@/shared/prisma/prisma'
import {authorized, cookieOpts, crossSite, fail, outdated, usedCookie} from '@/shared/lib/topicQuiz/access'
import {catalog} from '@/shared/lib/topicQuiz/catalog'
import {readPreset} from '@/shared/lib/topicQuiz/presets'
import type {SaveState} from '@/shared/lib/topicQuiz/model'

type Params = {params: Promise<{id: string}>}
export async function GET(req: NextRequest, {params}: Params) {
  const {id} = await params
  const download = req.nextUrl.searchParams.has('download')
  const preset = catalog.find((t) => t.id === id)
  if (preset) {
    const test = readPreset(preset)
    if (download) return (await import('@/shared/lib/topicQuiz/filing')).downloadTest(test)
    return Response.json({stage: 'ready', test, saveState: 'preset'})
  }
  const data = await authorized(req, id)
  if (!data) return fail(404, 'NOT_FOUND')
  const {row, user, test} = data
  let stage = row.stage
  if (!test && row.updatedAt < outdated() && stage !== 'missing') stage = 'failed'
  let saveState: SaveState = row.saveState as SaveState
  if (!row.ownerId) saveState = user ? 'login' : 'guest'
  else if ((saveState === 'saving' || saveState === 'pending') && row.updatedAt.getTime() < Date.now() - 5 * 60_000)
    saveState = 'failed'
  if (download && test) return (await import('@/shared/lib/topicQuiz/filing')).downloadTest(test)
  const res = NextResponse.json(
    {stage, topic: row.topic, level: row.level, count: row.count, test, saveState},
    {headers: {'Cache-Control': 'private, no-store'}}
  )
  if (test && !row.ownerId) res.cookies.set(usedCookie, '1', cookieOpts)
  return res
}
export async function POST(req: NextRequest, {params}: Params) {
  if (crossSite(req) || !req.headers.get('content-type')?.startsWith('application/json')) return fail(403, 'ORIGIN')
  const {id} = await params
  const data = await authorized(req, id)
  if (!data?.test || !data.user) return fail(404, 'NOT_FOUND')
  const {row, user, test} = data
  if (!row.ownerId) {
    const claimed = await prisma.topicQuiz.updateMany({
      where: {id, guestHash: row.guestHash, ownerId: null},
      data: {ownerRole: user.role, ownerId: user.id, guestHash: null}
    })
    if (!claimed.count) return fail(409, 'RELOAD')
  }
  const {fileQuiz} = await import('@/shared/lib/topicQuiz/filing')
  const saveState = await fileQuiz(id, test, user)
  const res = NextResponse.json({saveState})
  if (!row.ownerId) res.cookies.set(usedCookie, '1', cookieOpts)
  return res
}
