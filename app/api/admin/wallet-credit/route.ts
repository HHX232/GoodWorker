import { NextResponse } from 'next/server'
import { auth } from '../../../../auth'
import { prisma } from '@/shared/prisma/prisma'
import { creditWallet } from '@/shared/lib/wallet/credits'

export async function POST(req: Request) {
  const session = await auth()
  if (session?.user?.role !== 'ADMIN' || !session.user.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { role, email, amountCents, requestId } = await req.json().catch(() => ({})) ?? {}
  if (!['TEACHER', 'STUDENT'].includes(role) || typeof email !== 'string' || !Number.isInteger(amountCents) ||
      amountCents <= 0 || amountCents > 100000 || typeof requestId !== 'string' || !/^[\da-f-]{36}$/i.test(requestId)) {
    return NextResponse.json({ error: 'Проверьте получателя и сумму (до $1000)' }, { status: 400 })
  }
  const query = { where: { email: email.trim().toLowerCase() }, select: { id: true } }
  const user = role === 'TEACHER' ? await prisma.teacher.findUnique(query) : await prisma.student.findUnique(query)
  if (!user) return NextResponse.json({ error: 'Аккаунт не найден' }, { status: 404 })
  await creditWallet({ ...user, role }, amountCents, 'admin-credit:' + session.user.id + ':' + requestId, 'Пополнение администратором')
  return NextResponse.json({ ok: true })
}
