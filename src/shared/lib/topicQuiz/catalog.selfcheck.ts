import assert from 'node:assert/strict'
import {catalog} from './catalog'
import {config, levels, subjects} from './model'
import {readPreset} from './presets'
import bank from './bank.json'

assert.equal(catalog.length, 40)
assert.deepEqual(Object.keys(bank).sort(), catalog.map((test) => test.id).sort())
for (const subject of Object.keys(subjects)) {
  const tests = catalog.filter((t) => t.subject === subject)
  assert.equal(tests.length, 10)
  assert.equal(new Set(tests.map((t) => t.topic)).size, 10)
  assert.deepEqual(new Set(tests.map((t) => t.level)), new Set(Object.keys(levels)))
}
for (const meta of catalog) {
  const {questions} = readPreset(meta)
  assert.equal(questions.length, 20, meta.id)
  assert.equal(new Set(questions.map((q) => q.text.trim().toLowerCase())).size, 20, meta.id)
  for (const q of questions) {
    assert.ok(q.text.trim() && q.why.trim() && Number.isInteger(q.answer) && q.options[q.answer], meta.id)
    assert.equal(q.options.length, 4)
    assert.equal(new Set(q.options.map((v) => v.trim())).size, 4, q.text)
    assert.ok(
      q.options.every((v) => v.trim()),
      meta.id
    )
  }
}
const input = {topic: '  Обыкновенные дроби ', level: 'easy', count: 5}
assert.equal(config(input)?.topic, 'Обыкновенные дроби')
assert.ok(config({...input, count: 50}))
for (const count of [4, 51, 5.5, null, '10']) assert.equal(config({...input, count}), undefined)
assert.equal(config({...input, level: 'other'}), undefined)
assert.equal(config({...input, topic: '  '}), undefined)
console.log('topic quiz catalog ok')
