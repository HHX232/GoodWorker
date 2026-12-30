import assert from 'node:assert/strict'
import {measure, type Presence} from './attendance'

function span(id: string, start: number, stop: number, connectionId = id): Presence[] {
  const base = {
    userId: id,
    sessionId: 'room',
    role: id === 'owner' ? 'TEACHER' : 'STUDENT',
    connectionId,
    internal: false
  }
  return [
    {...base, event: 'join', at: new Date(1000 * (start + 1))},
    {...base, event: 'leave', at: new Date(1000 * (stop + 1))}
  ]
}
const owner = span('owner', 0, 800)
const calc = (...a: Presence[]) => measure('owner', [...owner, ...a].reverse())
assert.equal(calc()?.lesson, false)
assert.equal(calc(...span('p', 501, 820))?.lesson, false)
assert.equal(calc(...span('p', 500, 900))?.sharedMs, 300000)
assert.equal(calc(...span('p', 500, 900))?.lesson, true)
assert.equal(calc(...span('p', 1000, 1300))?.sharedMs, 0)
assert.equal(calc(...span('p', 0, 800).map((e) => ({...e, internal: true})))?.lesson, false)
assert.equal(calc(...span('p', 0, 800).map((e) => ({...e, role: 'TEACHER'})))?.lesson, false)
assert.equal(calc(...span('p', 0, 800).slice(0, 1)), null)
const group = calc(...span('s', 0, 100), ...span('s', 200, 500, 's2'), ...span('t', 300, 750))
assert.equal(group?.sharedMs, 650000)
assert.equal(group?.students.get('s'), 400000)
assert.equal(group?.students.get('t'), 450000)
assert.equal(
  measure('owner', [...span('owner', 0, 60), ...span('owner', 700, 800, 'o2'), ...span('s', 0, 900)])?.sharedMs,
  160000
)
assert.equal(measure('owner', [...span('owner', 0, 19000), ...span('s', 0, 19000)])?.sharedMs, 19000000)
console.log('attendance checks OK')
