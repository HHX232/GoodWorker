import {auth} from '../../../../auth'
import {prisma} from '@/shared/prisma/prisma'
import {checkAccess} from '@/shared/lib/videoRoom/access'
import {NextRequest, NextResponse} from 'next/server'

// Only resolve an explicit invitation from a linked teacher, never a public room by proximity.
export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session?.user?.id || session.user.role !== 'STUDENT') return NextResponse.json({}, {status: 403})
  const teacherId = req.nextUrl.searchParams.get('teacherId')
  if (!teacherId || !session.user.email) return NextResponse.json({})
  const link = await prisma.teacherStudent.findFirst({
    where: {teacherId, studentId: session.user.id},
    select: {teacherId: true}
  })
  if (!link) return NextResponse.json({})
  const rooms = await prisma.videoCallRoom.findMany({
    where: {
      ownerId: teacherId,
      ownerRole: 'TEACHER',
      accessType: 'SELECTED',
      allowedEmails: {has: session.user.email},
      endedAt: null,
      createdAt: {gte: new Date(Date.now() - 4 * 3600_000)}
    },
    take: 2,
    select: {id: true, ownerId: true, accessType: true, allowedEmails: true}
  })
  if (rooms.length !== 1 || !(await checkAccess(rooms[0], session))) return NextResponse.json({})
  return NextResponse.json({id: rooms[0].id}, {headers: {'Cache-Control': 'private, no-store'}})
}
