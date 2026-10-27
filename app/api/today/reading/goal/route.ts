import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/shared/prisma/prisma'
import { getFilesSessionUser } from '@/shared/lib/tutorFiles/access'
import { canReadBook } from '@/shared/lib/tutorFiles/books'
import { parseGoal } from '@/shared/lib/today/readingModel'

// PUT /api/today/reading/goal {fileId, pagesPerDay} — ученик сам задаёт дневную цель по книге,
// которую может читать. 401 без сессии, 403 не ученику / нет доступа к книге, 400 плохая цель. → { goal }
export async function PUT(req: NextRequest) {
  try {
    const user = await getFilesSessionUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (user.role !== 'STUDENT') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const body = await req.json().catch(() => ({}))
    const fileId = typeof body?.fileId === 'string' ? body.fileId : null
    const goal = parseGoal(body?.pagesPerDay)
    if (!fileId || goal === null) return NextResponse.json({ error: 'BAD_GOAL' }, { status: 400 })
    if (!(await canReadBook(user, fileId))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    await prisma.todayReadingGoal.upsert({
      where: { fileId_studentId: { fileId, studentId: user.id } },
      create: { fileId, studentId: user.id, pagesPerDay: goal },
      update: { pagesPerDay: goal },
    })
    return NextResponse.json({ goal })
  } catch (e) {
    console.error('[PUT /api/today/reading/goal]', e)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
