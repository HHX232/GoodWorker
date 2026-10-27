// npx tsx src/shared/lib/today/readingModel.selfcheck.ts → «readingModel ok»
import assert from 'node:assert/strict'
import { dayKeyAt, pagesOn, parseGoal, readingDays, shiftKey, streakOf, type ReadRow } from './readingModel'

const today = '2026-10-27'
const days = (...offsets: number[]) => new Set(offsets.map(o => shiftKey(today, o)))

// местная дата по смещению: 23:30 UTC в Москве (−180) — уже следующий день, в Нью-Йорке (+240) — тот же
assert.equal(dayKeyAt(new Date('2026-10-26T23:30:00Z'), -180), '2026-10-27')
assert.equal(dayKeyAt(new Date('2026-10-26T23:30:00Z'), 240), '2026-10-26')
assert.equal(shiftKey('2026-03-01', -1), '2026-02-28')

// пусто — серии нет
assert.deepEqual(streakOf(new Set(), today), { days: 0, readToday: false, idleLeft: 0, week: Array(7).fill(false) })

// читал сегодня и вчера: серия 2, запас полный
let s = streakOf(days(0, -1), today)
assert.equal(s.days, 2); assert.equal(s.readToday, true); assert.equal(s.idleLeft, 2)
assert.deepEqual(s.week, [false, false, false, false, false, true, true])

// два пустых дня между чтениями не рвут серию, три — рвут
assert.equal(streakOf(days(0, -3, -6), today).days, 3)
assert.equal(streakOf(days(0, -4), today).days, 1)

// последнее чтение вчера — можно пропустить ещё 2 дня (сегодня и завтра)
s = streakOf(days(-1, -2), today)
assert.equal(s.days, 2); assert.equal(s.readToday, false); assert.equal(s.idleLeft, 2)
// позавчера — остался 1 день; три дня назад — сегодня последний шанс; четыре — серия сгорела
assert.equal(streakOf(days(-2), today).idleLeft, 1)
s = streakOf(days(-3, -4), today)
assert.equal(s.days, 2); assert.equal(s.idleLeft, 0)
assert.equal(streakOf(days(-4, -5), today).days, 0)

// будущие дни (сдвиг часов у клиента) в серию не попадают
assert.equal(streakOf(days(1, 0), today).days, 1)

// страницы за день и дни чтения — по местной дате клиента
const at = (iso: string) => new Date(iso)
const rows: ReadRow[] = [
  { fileId: 'b', page: 1, firstReadAt: at('2026-10-20T10:00:00Z'), lastReadAt: at('2026-10-27T08:00:00Z') },
  { fileId: 'b', page: 2, firstReadAt: at('2026-10-27T08:01:00Z'), lastReadAt: at('2026-10-27T08:01:00Z') },
  { fileId: 'b', page: 3, firstReadAt: at('2026-10-25T21:30:00Z'), lastReadAt: at('2026-10-25T21:30:00Z') },
]
assert.equal(pagesOn(rows, today, 0), 2)
assert.deepEqual([...readingDays(rows, 0)].sort(), ['2026-10-20', '2026-10-25', '2026-10-27'])
assert.deepEqual([...readingDays(rows, -180)].sort(), ['2026-10-20', '2026-10-26', '2026-10-27'])

// цель — целое 1..200
assert.equal(parseGoal(10), 10)
for (const bad of [0, 201, 2.5, '10', null, undefined]) assert.equal(parseGoal(bad), null)

console.log('readingModel ok')
