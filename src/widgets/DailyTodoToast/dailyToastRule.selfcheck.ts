// npx tsx src/widgets/DailyTodoToast/dailyToastRule.selfcheck.ts → «dailyToastRule ok»
import assert from 'node:assert/strict'
import {isTodayPath, shouldShowDailyToast} from './dailyToastRule'

const today = '2026-10-27'
const base = {role: 'TEACHER', pathname: '/calendar', stored: null as string | null, today}

// ист. 1: обе роли (ADMIN = репетитор), гостю — никогда
assert.equal(shouldShowDailyToast(base), true)
assert.equal(shouldShowDailyToast({...base, role: 'ADMIN'}), true)
assert.equal(shouldShowDailyToast({...base, role: 'STUDENT'}), true)
assert.equal(shouldShowDailyToast({...base, role: undefined}), false)
assert.equal(shouldShowDailyToast({...base, role: 'USER'}), false)

// ист. 2: раз в календарный день
assert.equal(shouldShowDailyToast({...base, stored: '2026-10-27'}), false)
assert.equal(shouldShowDailyToast({...base, stored: '2026-10-26'}), true)

// ист. 3: не на /today и не в звонке; /calendar — не звонок
assert.equal(shouldShowDailyToast({...base, pathname: '/today'}), false)
assert.equal(shouldShowDailyToast({...base, pathname: '/call'}), false)
assert.equal(shouldShowDailyToast({...base, pathname: '/call/room-42'}), false)
assert.equal(shouldShowDailyToast({...base, pathname: '/student-calendar'}), true)
assert.equal(shouldShowDailyToast({...base, pathname: '/today/extra'}), false)
// «/call…» = раздел звонка, а не любой путь с таким префиксом
assert.equal(shouldShowDailyToast({...base, pathname: '/callx'}), true)
assert.equal(shouldShowDailyToast({...base, pathname: '/call-history'}), true)
assert.equal(shouldShowDailyToast({...base, pathname: '/todayx'}), true)

// висящий тост закрывается при переходе на /today
assert.equal(isTodayPath('/today'), true)
assert.equal(isTodayPath('/today/extra'), true)
assert.equal(isTodayPath('/todayx'), false)
assert.equal(isTodayPath('/calendar'), false)

console.log('dailyToastRule ok')
