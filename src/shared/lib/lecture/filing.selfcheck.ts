import assert from 'node:assert/strict'
import { matchSubjectFolder, needsNoteTitle, subjectKey } from './filing'

const courses = [{ name: 'Матанализ' }, { name: 'Матанализ и геометрия' }]
for (const name of ['матанализ', 'Матан', 'Математический анализ', ' Мат. анализ и геометрия ']) {
  assert.equal(matchSubjectFolder(name, courses), courses[1])
}
assert.equal(matchSubjectFolder('Геометрия', courses), undefined)
assert.equal(matchSubjectFolder('', courses), undefined)
assert.notEqual(subjectKey('C++'), subjectKey('C'))
assert.equal(needsNoteTitle('Лекция 14 декабря в 11:15'), true)
assert.equal(needsNoteTitle('Предел последовательности'), false)
console.log('lecture filing ok')
