import { winterCreditAvailable } from '@/shared/lib/winterCampaign'
import assert from 'node:assert/strict'
import { prisma } from '@/shared/prisma/prisma'
import { creditWallet, grantVipCredits, grantZeroGift } from './credits'
import { requireWalletBalance, InsufficientBalanceError } from './wallet'

async function run() {
  const account = await prisma.student.create({ data: { name: 'Wallet credit check', email: crypto.randomUUID() + '@example.test', isVip: true } })
  const user = { id: account.id, role: 'STUDENT' } as const
  const balance = async () => (await prisma.student.findUniqueOrThrow({ where: { id: user.id } })).balanceCents
  try {
    await Promise.all([grantVipCredits(user), grantVipCredits(user)])
    assert.equal(await balance(), winterCreditAvailable() ? 900 : 500)
    assert.equal(await grantZeroGift(user), false)
    await requireWalletBalance(user)
    assert.equal(await balance(), winterCreditAvailable() ? 900 : 500)
    await prisma.student.update({ where: { id: user.id }, data: { balanceCents: 0 } })
    const gifts = await Promise.all([grantZeroGift(user), grantZeroGift(user)])
    assert.equal(gifts.filter(Boolean).length, 1)
    assert.equal(await balance(), 100)
    assert.equal(await prisma.notification.count({ where: { studentId: user.id, type: 'WALLET_GIFT' } }), 1)
    await prisma.student.update({ where: { id: user.id }, data: { balanceCents: 0 } })
    await assert.rejects(requireWalletBalance(user), InsufficientBalanceError)
    assert.equal(await balance(), 0)
    const nextMonth = new Date()
    nextMonth.setUTCDate(1)
    nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1)
    await grantVipCredits(user, nextMonth)
    assert.equal(await balance(), 500)
    const key = crypto.randomUUID()
    await Promise.all([creditWallet(user, 250, key, 'Test'), creditWallet(user, 250, key, 'Test')])
    assert.equal(await balance(), 750)
    console.log('VIP monthly credit, retry, lifetime zero gift, notification and admin credit ok')
  } finally {
    await prisma.walletTransaction.deleteMany({ where: { studentId: user.id } })
    await prisma.student.delete({ where: { id: user.id } })
    await prisma.$disconnect()
  }
}

run().catch(error => { console.error(error); process.exitCode = 1 })
