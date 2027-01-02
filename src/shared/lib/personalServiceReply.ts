import { prisma } from '@/shared/prisma/prisma'
import { NextResponse } from 'next/server'
import { auth } from '../../../auth'

// A declined invitation is a zero-value CANCELLED reply. Keep it separate from
// cancelled lessons in the student's history, even if the offer is reassigned.
export const declinePrefix = 'declined:'

type PersonalService = {
  id: string
  targetStudentId: string | null
  isPersonal: boolean
  price: number
}

export async function replyToPersonalService(id: string, answer: 'accept' | 'decline') {
  const session = await auth()
  if (!session?.user?.id || session.user.role !== 'STUDENT') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const studentId = session.user.id
  try {
    return await prisma.$transaction(async tx => {
      // Serialize replies from different tabs with bookings and offer edits.
      const [service] = await tx.$queryRaw<PersonalService[]>`
        SELECT id, "targetStudentId", "isPersonal", price FROM "Service" WHERE id = ${id} FOR UPDATE
      `
      if (!service) return NextResponse.json({ error: 'Service not found' }, { status: 404 })
      if (!service.isPersonal || service.targetStudentId !== studentId) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }

      const previous = await tx.serviceBooking.findFirst({
        where: { serviceId: id, studentId },
        select: { id: true },
      })
      if (previous) {
        if (answer === 'decline' && previous.id.startsWith(declinePrefix)) {
          return NextResponse.json({ declined: true })
        }
        return NextResponse.json({ error: 'Already answered' }, { status: 409 })
      }
      if (answer === 'decline') {
        await tx.serviceBooking.create({
          data: { id: declinePrefix + crypto.randomUUID(), serviceId: id, studentId, status: 'CANCELLED', finalPrice: 0 },
        })
        return NextResponse.json({ declined: true })
      }

      const booking = await tx.serviceBooking.create({
        data: { serviceId: id, studentId, status: 'CONFIRMED', finalPrice: service.price },
      })
      return NextResponse.json({ booking }, { status: 201 })
    })
  } catch (error) {
    console.error('[personalServiceReply]', error)
    return NextResponse.json({ error: 'Failed to save reply' }, { status: 500 })
  }
}
