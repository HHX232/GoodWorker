import { needsPublicOffer } from '@/shared/lib/firstServiceReminder'
import { prisma } from '@/shared/prisma/prisma'

jest.mock('@/shared/prisma/prisma', () => ({ prisma: { service: { findFirst: jest.fn() } } }))

test('checks public offers on every visit, including after publishing and removing an offer', async () => {
  const find = prisma.service.findFirst as jest.Mock
  find.mockResolvedValueOnce(null).mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'public' }).mockResolvedValueOnce(null)
  for (const show of [true, true, false, true]) {
    expect(await needsPublicOffer('teacher')).toBe(show)
    expect(find).toHaveBeenLastCalledWith({
      where: { teacherId: 'teacher', targetStudentId: null },
      select: { id: true },
    })
  }
})
