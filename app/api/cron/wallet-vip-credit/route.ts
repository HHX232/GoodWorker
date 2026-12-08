import { winterCreditAvailable } from '@/shared/lib/winterCampaign'
import { prisma } from '@/shared/prisma/prisma'
import { grantVipCredits } from '@/shared/lib/wallet/credits'
import { NextResponse } from 'next/server'

export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get('authorization') !== 'Bearer ' + process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const now = new Date()
  const query = { where: winterCreditAvailable(now) ? {} : { isVip: true, OR: [{ vipExpiresAt: null }, { vipExpiresAt: { gt: now } }] }, select: { id: true } }
  const [teachers, students] = await Promise.all([prisma.teacher.findMany(query), prisma.student.findMany(query)])
  for (const user of teachers) await grantVipCredits({ ...user, role: 'TEACHER' }, now)
  for (const user of students) await grantVipCredits({ ...user, role: 'STUDENT' }, now)
  return NextResponse.json({ checked: teachers.length + students.length })
}
