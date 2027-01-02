export type Mistake = {
  id: string
  createdAt: string
  description: string | null
  fragment: string | null
  isCorrection: boolean
  categories: {id: string; name: string}[]
}

export type RangeDays = 28 | 84 | 'all'
export type Topic = {
  id: string
  name: string
  errors: number
  corrections: number
  days: Set<number>
  entries: Mistake[]
}
const DAY = 86400000
// Calendar days in the student's timezone, including weeks with a DST change.
function day(d: Date) {
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY
}

export function progress(entries: Mistake[], range: RangeDays, now: Date) {
  const today = day(now)
  const first = range === 'all' && entries.length ? day(new Date(entries[entries.length - 1].createdAt)) : today
  const days = range === 'all' ? Math.max(1, today - first + 1) : range
  const start = today - days + 1
  const span = range === 'all' ? Math.ceil(days / 6) : range / 4
  const buckets = Array.from({length: Math.ceil(days / span)}, (_, i) => ({
    start: new Date((start + i * span) * DAY),
    end: new Date(Math.min(today, start + (i + 1) * span - 1) * DAY),
    errors: 0,
    corrections: 0
  }))
  const topics = new Map<string, Topic>()
  const rows: Mistake[] = []
  let errors = 0
  for (const entry of entries) {
    const d = day(new Date(entry.createdAt))
    if (d < start || d > today) continue
    rows.push(entry)
    const type = entry.isCorrection ? 'corrections' : 'errors'
    buckets[Math.floor((d - start) / span)][type]++
    if (!entry.isCorrection) errors++
    for (const category of entry.categories.length ? entry.categories : [{id: '', name: ''}]) {
      let topic = topics.get(category.id)
      if (!topic) {
        topic = {...category, errors: 0, corrections: 0, days: new Set<number>(), entries: []}
        topics.set(category.id, topic)
      }
      topic.entries.push(entry)
      topic[type]++
      if (!entry.isCorrection) topic.days.add(d)
    }
  }
  return {
    errors,
    corrections: rows.length - errors,
    rows,
    buckets,
    topics: [...topics.values()].sort((a, b) => b.errors - a.errors || b.days.size - a.days.size)
  }
}
