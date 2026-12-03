import assert from 'node:assert/strict'
import { prisma } from '@/shared/prisma/prisma'
import { addUsage } from './ai'
import { chargeLectureMinutes } from './pricing'

async function run() {
  const user = await prisma.student.create({ data: { email: crypto.randomUUID() + '@example.test', name: 'Lecture billing check', balanceCents: 500 } })
  const note = await prisma.lectureNote.create({ data: { ownerId: user.id, ownerRole: 'STUDENT', title: 'Billing check', recordedMs: 61000 } })
  const balance = async () => (await prisma.student.findUniqueOrThrow({ where: { id: user.id } })).balanceCents
  const usage = { promptTokens: 1000, promptCacheHitTokens: 0, promptCacheMissTokens: 1000, completionTokens: 500 }
  try {
    await addUsage(note.id, usage, 'callAuto')
    assert.equal(await balance(), 500)
    await addUsage(note.id, usage)
    const afterEdit = await balance()
    assert.ok(afterEdit < 500)
    await Promise.all([chargeLectureMinutes(note.id), chargeLectureMinutes(note.id)])
    assert.equal(await balance(), afterEdit - 2)
    assert.equal(await prisma.walletTransaction.count({ where: { studentId: user.id } }), 2)
    console.log('Free call notes, paid editing, concurrent minute billing ok')
  } finally {
    await prisma.walletTransaction.deleteMany({ where: { studentId: user.id } })
    await prisma.lectureNote.delete({ where: { id: note.id } })
    await prisma.student.delete({ where: { id: user.id } })
    await prisma.$disconnect()
  }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
