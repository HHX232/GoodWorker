import assert from 'node:assert/strict'
import {profileVariant} from './profileVariant'
assert.equal(profileVariant(null), 'A')
assert.equal(profileVariant('test', 'A'), 'A')
assert.equal(profileVariant('test', 'B'), 'B')
const ids = Array.from({length: 100000}, (_, i) => 'account-' + i)
const b = ids.filter((id) => profileVariant(id) === 'B')
assert.ok(b.length > 64000 && b.length < 66000)
assert.ok(b.every((id) => profileVariant(id, 'invalid') === 'B'))
console.log('profile B', b.length, '/', ids.length)
