export type Presence = {
  sessionId: string
  connectionId: string
  userId: string
  role: string
  event: string
  at: Date
  internal: boolean
}

export const LESSON_MS = 300_000

// One LiveKit room SID per session. A group contributes wall time once, even
// if several students are connected. Keep individual overlaps for student stats.
export function measure(ownerId: string, events: Presence[]) {
  const active = new Map<string, Presence>()
  const students = new Map<string, number>()
  let last = 0,
    ownerMs = 0,
    sharedMs = 0,
    first = 0,
    end = 0,
    incomplete = false
  let firstShared = 0,
    lastShared = 0
  for (const e of [...events].sort(
    (a, b) =>
      a.at.getTime() - b.at.getTime() ||
      ['join', 'leave', 'finish'].indexOf(a.event) - ['join', 'leave', 'finish'].indexOf(b.event)
  )) {
    const now = e.at.getTime()
    const delta = now - last
    const people = [...active.values()]
    if (delta > 0 && people.some((p) => p.userId === ownerId && p.role === 'TEACHER')) {
      first ||= last
      end = now
      ownerMs += delta
      const present = new Set(people.filter((p) => p.role === 'STUDENT' && p.userId !== ownerId).map((p) => p.userId))
      if (present.size) {
        firstShared ||= last
        lastShared = now
        sharedMs += delta
        for (const id of present) students.set(id, (students.get(id) ?? 0) + delta)
      }
    }
    last = now
    if (e.event === 'finish') {
      // An absent leave must never be extended to a timeout or cleanup.
      if (active.size) incomplete = true
      break
    }
    if (e.internal || !e.userId) continue
    if (e.event === 'join') active.set(e.connectionId, e)
    else if (!active.delete(e.connectionId)) incomplete = true
  }
  if (incomplete || active.size || !ownerMs) return null
  return {
    ownerMs,
    sharedMs,
    students,
    lesson: sharedMs >= LESSON_MS,
    start: new Date(firstShared || first),
    end: new Date(lastShared || end)
  }
}
