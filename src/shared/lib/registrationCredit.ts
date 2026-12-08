import { randomUUID } from 'node:crypto'
import { winterCreditAvailable, winterCreditId } from './winterCampaign'

const welcomeStart = Date.parse('2026-12-08T20:38:00+03:00')
const welcomeEnd = welcomeStart + 7 * 24 * 60 * 60 * 1000

// The account and its ledger entries are created in the same Prisma transaction.
export function registrationCredit(role: 'STUDENT' | 'TEACHER', now = new Date()) {
  if (!winterCreditAvailable(now)) return {}
  const id = randomUUID()
  const welcome = role === 'TEACHER' && +now >= welcomeStart && +now < welcomeEnd
  const balanceCents = welcome ? 900 : 400
  const base = { type: 'DEPOSIT' as const, userRole: role }
  const monthly = { ...base, id: winterCreditId(role, id), amountCents: 400, balanceAfterCents: 400, description: 'Бонус на месяц · декабрь 2026' }
  const entries = welcome ? [monthly, { ...base, amountCents: 500, balanceAfterCents: balanceCents, description: 'Приветственный бонус репетитору' }] : [monthly]
  return { id, balanceCents, walletTransactions: { create: entries } }
}
