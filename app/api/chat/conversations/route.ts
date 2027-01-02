import { checkRateLimit } from '@/shared/api/rate-limit'
import { listedTeacher } from '@/shared/lib/listedTeacher'
import { prisma } from '@/shared/prisma/prisma'
import { NextRequest, NextResponse } from 'next/server'
import {
  buildConversationSummary,
  conversationIdsForPair,
  conversationWhereForUser,
  getChatSessionUser,
  hasTeacherStudentLink,
} from '@/shared/lib/chat/access'

// GET /api/chat/conversations — list of the current user's dialogs (both TEACHER and
// STUDENT roles), newest activity first. Each entry carries the other side's
// profile, a preview of the last message, and how many of their messages are unread.
export async function GET() {
  try {
    const user = await getChatSessionUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const conversations = await prisma.conversation.findMany({
      where: conversationWhereForUser(user),
      orderBy: { lastMessageAt: 'desc' },
    })

    const summaries = await Promise.all(
      conversations.map(c => buildConversationSummary(c, user.role))
    )

    return NextResponse.json({ conversations: summaries })
  } catch (e) {
    console.error('[GET /api/chat/conversations]', e)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}

// POST /api/chat/conversations {otherId} — get-or-create the dialog between the
// current user and `otherId`. A profile enquiry opens only chat, never a TeacherStudent link.
export async function POST(req: NextRequest) {
  try {
    const user = await getChatSessionUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await req.json().catch(() => ({}))
    const otherId = typeof body?.otherId === 'string' ? body.otherId : null
    if (!otherId) return NextResponse.json({ error: 'otherId required' }, { status: 400 })

    const { teacherId, studentId } = conversationIdsForPair(user, otherId)

    if (!(await hasTeacherStudentLink(teacherId, studentId))) {
      const enquiry = user.role === 'STUDENT' && body?.profileEnquiry === true && teacherId !== studentId &&
        await prisma.teacher.findFirst({
          where: { id: teacherId, ...listedTeacher, isBanned: false },
          select: { id: true },
        })
      if (!enquiry) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

      // Rate-limit first contacts only. Reopening an existing chat is always free.
      const existing = await prisma.conversation.findUnique({
        where: { teacherId_studentId: { teacherId, studentId } },
      })
      if (existing) return NextResponse.json({ conversation: await buildConversationSummary(existing, user.role) })
      if (!await checkRateLimit('profile-enquiry:' + studentId, { max: 10, windowMs: 15 * 60 * 1000 })) {
        return NextResponse.json({ error: 'Too many enquiries' }, { status: 429 })
      }
    }

    const conversation = await prisma.conversation.upsert({
      where: { teacherId_studentId: { teacherId, studentId } },
      create: { teacherId, studentId },
      update: {},
    })

    const summary = await buildConversationSummary(conversation, user.role)
    return NextResponse.json({ conversation: summary })
  } catch (e) {
    console.error('[POST /api/chat/conversations]', e)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
