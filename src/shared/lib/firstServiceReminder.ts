import { prisma } from '@/shared/prisma/prisma'

export async function needsPublicOffer(teacherId: string) {
  // Same public visibility rule as the catalog. Personal invitations don't count.
  const offer = await prisma.service.findFirst({
    where: { teacherId, targetStudentId: null },
    select: { id: true },
  })
  return !offer
}
