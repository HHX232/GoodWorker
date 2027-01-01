import { hasStorageAccess } from '@/shared/lib/tutorFiles/access'
import { makeHomeworkFolders } from '@/shared/lib/tutorFiles/homework'
import { prisma } from '@/shared/prisma/prisma'
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '../../../auth'
import { createNotification, NOTIFICATION_TYPES } from '@/shared/lib/notifications'
import { tplHomeworkAssigned } from '@/shared/lib/notificationTemplates'
import { postEventCard } from '@/shared/lib/chat/access'

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id || session.user.role !== 'TEACHER' && session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const { title, content, sendAt, dueAt } = body
    const teacherId = session.user.id
    const template = body.template === true
    const studentIds: string[] = template ? [] : Array.isArray(body.studentIds) ? [...new Set<string>(body.studentIds)] : []

    if (typeof title !== 'string' || !title.trim()) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 })
    }
    if (!template && (!studentIds.length || studentIds.some(id => typeof id !== 'string' || !id))) {
      return NextResponse.json({ error: 'At least one student is required' }, { status: 400 })
    }
    if (!content?.blocks || !Array.isArray(content.blocks) || content.blocks.length === 0) {
      return NextResponse.json({ error: 'At least one content block is required' }, { status: 400 })
    }

    if (template) {
      const homework = await prisma.homework.create({
        data: {teacherId, title: title.trim(), content: {blocks: content.blocks}},
        select: {id: true},
      })
      return NextResponse.json({homework})
    }

    const withStorage = body.withStorage === true && await hasStorageAccess(teacherId)
    const lessonId = typeof body.lessonId === 'string' ? body.lessonId.slice(0, 180) : ''
    const homework = await prisma.$transaction(async tx => {
      const links = await tx.teacherStudent.findMany({
        where: {teacherId, studentId: {in: studentIds}},
        select: {studentId: true, student: {select: {name: true}}},
      })
      if (links.length !== studentIds.length) return null
      const work = await tx.homework.create({
        data: {
          teacherId,
          title: title.trim(),
          content: {
            blocks: content.blocks,
            ...(lessonId ? {lessonId} : {}),
            ...(body.pair === true && studentIds.length === 2 ? {pair: true} : {}),
          },
          sendAt: sendAt ? new Date(sendAt) : null,
          dueAt: dueAt ? new Date(dueAt) : null,
          assignments: {create: studentIds.map(studentId => ({studentId}))},
        },
        include: {assignments: {select: {id: true, studentId: true}}},
      })
      if (withStorage) await makeHomeworkFolders(tx, work, new Map(links.map(l => [l.studentId, l.student.name])))
      return work
    })
    if (!homework) return NextResponse.json({error: 'Forbidden'}, {status: 403})

    // Send Telegram notifications to students (fire-and-forget)
    try {
      const studentIds = homework.assignments.map((a: { studentId: string }) => a.studentId)
      const students = await prisma.student.findMany({
        where: { id: { in: studentIds }, NOT: { telegramChatId: null } },
        select: { telegramChatId: true, name: true },
      })

      const { sendTelegramMessage } = await import('@/lib/telegram')
      const dueText = homework.dueAt
        ? `\nСрок: ${new Date(homework.dueAt).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}`
        : ''

      await Promise.allSettled(
        students.map(s =>
          s.telegramChatId
            ? sendTelegramMessage(
                BigInt(s.telegramChatId as bigint),
                `📚 Новое домашнее задание!\n\n*${homework.title}*${dueText}\n\nОткройте приложение для просмотра.`
              )
            : Promise.resolve()
        )
      )
    } catch {}

    // Site notifications
    const tpl = tplHomeworkAssigned(homework.title, homework.dueAt?.toISOString() ?? null)
    await Promise.allSettled(
      homework.assignments.map((a: { studentId: string; id: string }) =>
        createNotification({
          type: NOTIFICATION_TYPES.HOMEWORK_ASSIGNED,
          ...tpl,
          studentId: a.studentId,
          payload: {
            homeworkId: homework.id,
            assignmentId: a.id,
          },
        })
      )
    )

    // Content-type breakdown ("3 texts, 2 tests") for the chat card — counted
    // from the same block array the homework editor/viewer already renders,
    // no separate schema field for this (Homework.content has none, see
    // shared PostBlockType shape).
    const blocks: Array<{ type?: string }> = Array.isArray((content as { blocks?: unknown[] })?.blocks)
      ? (content as { blocks: Array<{ type?: string }> }).blocks
      : []
    const countByType = (type: string) => blocks.filter(b => b?.type === type).length
    const contentCounts = {
      text: countByType('TEXT'),
      media: countByType('MEDIA'),
      audio: countByType('AUDIO'),
      test: countByType('TEST_LINK') + countByType('MINI_TEST'),
      files: countByType('FILE_LIST'),
    }

    // Chat event card (R13) — same payload as the notification above, plus
    // sendAt/dueAt/contentCounts so MessageBubble/EventCard can render the
    // access window and content summary without another fetch.
    await Promise.allSettled(
      homework.assignments.map((a: { studentId: string; id: string }) =>
        postEventCard({
          teacherId: session.user.id,
          studentId: a.studentId,
          eventType: 'HOMEWORK_ASSIGNED',
          payload: {
            homeworkId: homework.id,
            assignmentId: a.id,
            title: homework.title,
            sendAt: homework.sendAt?.toISOString() ?? null,
            dueAt: homework.dueAt?.toISOString() ?? null,
            contentCounts,
          },
        }).catch(e => console.error('[POST /api/homework] postEventCard failed', e))
      )
    )

    return NextResponse.json({ homework })
  } catch (e) {
    console.error('[POST /api/homework]', e)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

export async function GET(_req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id || session.user.role !== 'TEACHER' && session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const homeworks = await prisma.homework.findMany({
      where: { teacherId: session.user.id, assignments: {some: {}} },
      orderBy: { createdAt: 'desc' },
      include: {
        assignments: {
          include: {
            student: { select: { id: true, name: true } },
            blockProgress: { select: { blockIndex: true } },
          },
        },
      },
    })

    return NextResponse.json({ homeworks })
  } catch (e) {
    console.error('[GET /api/homework]', e)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
