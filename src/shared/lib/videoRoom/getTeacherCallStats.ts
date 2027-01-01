import {prisma} from '@/shared/prisma/prisma'
import {LESSON_MS, measure, type Presence} from './attendance'

type Row = Presence & {roomId: string; ownerId: string; name: string; topic: string | null; email: string | null}
export async function videoStats(owner?: string, student?: string) {
  const excluded = (process.env.GW_INTERNAL_EMAILS ?? '')
    .toLowerCase()
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  // Identity strings and transcripts are not evidence of attendance. Only
  // authenticated LiveKit deliveries can contribute intervals.
  const rows = await prisma.$queryRaw<Row[]>`
 SELECT e.*,r."ownerId",r.name,r.topic,lower(coalesce(s.email,t.email)) AS email,
 (e.role='ADMIN' OR a.id IS NOT NULL OR coalesce(s.email,t.email,'') ILIKE '%@seed.dev'
 OR coalesce(s.email,t.email) IS NULL) AS internal
 FROM "CallAttendance" e JOIN "VideoCallRoom" r ON r.id=e."roomId"
 LEFT JOIN "Student" s ON e.role='STUDENT' AND e."userId"=s.id
 LEFT JOIN "Teacher" t ON e.role='TEACHER' AND e."userId"=t.id
 LEFT JOIN "AdminEmail" a ON lower(a.email)=lower(coalesce(s.email,t.email))
 WHERE r."ownerRole"='TEACHER' AND (${owner ?? null}::text IS NULL OR r."ownerId"=${owner ?? null})
 AND (${student ?? null}::text IS NULL OR EXISTS (SELECT 1 FROM "CallAttendance" u
 WHERE u."roomId"=r.id AND u."userId"=${student ?? null}))
 AND (r."endedAt" IS NOT NULL OR EXISTS(SELECT 1 FROM "CallAttendance" f
 WHERE f."roomId"=r.id AND f."sessionId"=e."sessionId" AND f.event='finish'))
 ORDER BY e.at`
  const sessions = new Map<string, Row[]>()
  for (const row of rows) {
    if (row.email && excluded.includes(row.email)) row.internal = true
    if (!sessions.has(row.sessionId)) sessions.set(row.sessionId, [])
    sessions.get(row.sessionId)!.push(row)
  }
  const trials = {solo: 0, short: 0, ms: 0}
  let unknown = 0
  const lessons = []
  for (const events of sessions.values()) {
    const r = events[0]
    if (!events.some((e) => e.userId === r.ownerId && e.role === 'TEACHER' && !e.internal)) continue
    if (events.some((e) => e.event !== 'finish' && e.internal)) continue
    const result = measure(r.ownerId, events)
    if (!result) {
      unknown++
      continue
    }
    if (!result.lesson) {
      if (result.sharedMs) trials.short++
      else trials.solo++
      trials.ms += result.ownerMs
      continue
    }
    if (student && (result.students.get(student) ?? 0) < LESSON_MS) continue
    lessons.push({
      id: r.roomId,
      name: r.name,
      topic: r.topic,
      createdAt: result.start,
      endedAt: result.end,
      durationHours: result.sharedMs / 3600000,
      ownerId: r.ownerId,
      participants: [
        {userId: r.ownerId, userRole: 'TEACHER', identity: '', sharedMs: result.sharedMs},
        ...[...result.students].map(([userId, sharedMs]) => ({userId, userRole: 'STUDENT', identity: '', sharedMs}))
      ]
    })
  }
  lessons.sort((a, b) => +b.createdAt - +a.createdAt)
  return {lessons, trials, unknown}
}

export async function adminVideoStats() {
  const {lessons, trials, unknown} = await videoStats()
  return {
    solo: trials.solo,
    short: trials.short,
    unknown,
    trialMinutes: Math.round(trials.ms / 60000),
    count: lessons.length,
    minutes: Math.round(lessons.reduce((s, c) => s + c.durationHours * 60, 0)),
    teachers: new Set(lessons.map((l) => l.ownerId)).size,
    students: new Set(lessons.flatMap((l) => l.participants.slice(1).map((p) => p.userId))).size
  }
}
export async function studentLessons(student: string, owner?: string) {
  return (await videoStats(owner, student)).lessons.map((l) => ({joinedAt: l.createdAt}))
}
export async function getTeacherCallStats(teacherId: string) {
  const {lessons} = await videoStats(teacherId)
  return {totalCalls: lessons.length, totalHours: +lessons.reduce((sum, c) => sum + c.durationHours, 0).toFixed(1)}
}
