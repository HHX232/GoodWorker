import {WebhookReceiver} from 'livekit-server-sdk'
import {prisma} from '@/shared/prisma/prisma'

export async function POST(req: Request) {
  const key = process.env.LIVEKIT_API_KEY,
    secret = process.env.LIVEKIT_API_SECRET
  if (!key || !secret) return new Response(null, {status: 503})
  let e
  try {
    e = await new WebhookReceiver(key, secret).receive(await req.text(), req.headers.get('authorization') ?? undefined)
  } catch {
    return new Response(null, {status: 401})
  }
  const ok = () => new Response(null, {status: 204})
  const event =
    e.event === 'participant_joined'
      ? 'join'
      : e.event === 'participant_left'
        ? 'leave'
        : e.event === 'room_finished'
          ? 'finish'
          : null
  if (!event || !e.room?.sid || !e.room.name || !e.id || !e.createdAt) return ok()
  const p = e.participant
  let userId = '',
    role = '',
    connectionId = ''
  if (event !== 'finish') {
    if (!p?.sid || p.kind !== 0 || !p.metadata) return ok()
    try {
      const m = JSON.parse(p.metadata)
      if (typeof m.gwId !== 'string' || !m.gwId || !['STUDENT', 'TEACHER', 'ADMIN'].includes(m.gwRole)) return ok()
      userId = m.gwId
      role = m.gwRole
      connectionId = p.sid
    } catch {
      return ok()
    }
  }
  const at = new Date(Number(e.createdAt) * 1000)
  await prisma.$executeRaw`INSERT INTO "CallAttendance"(id,"roomId","sessionId","connectionId","userId",role,event,at)
    SELECT ${e.id},id,${e.room.sid},${connectionId},${userId},${role},${event},${at}
    FROM "VideoCallRoom" WHERE name=${e.room.name} ON CONFLICT(id) DO NOTHING`
  return ok()
}
