import {prisma} from '@/shared/prisma/prisma'

export async function checkAccess(
  room: {ownerId: string; accessType: string; allowedEmails: string[]},
  session: {user: {id: string; email?: string | null; role?: string}}
): Promise<boolean> {
  if (room.ownerId === session.user.id) return true
  if (room.accessType === 'ALL') return true
  if (room.accessType === 'NOBODY') return false
  if (room.accessType === 'SELECTED') {
    return room.allowedEmails.includes(session.user.email ?? '')
  }
  if (room.accessType === 'MY_STUDENTS') {
    // student must be linked to the room owner (teacher)
    const link = await prisma.teacherStudent.findFirst({
      where: {teacherId: room.ownerId, studentId: session.user.id}
    })
    return !!link
  }
  return false
}
