import {listTeachers} from '@/shared/lib/listTeachers'
import {prisma} from '@/shared/prisma/prisma'

jest.mock('@/shared/prisma/prisma', () => ({prisma: {teacher: {findMany: jest.fn(), count: jest.fn()}}}))
jest.mock('@/shared/lib/seo/teacherSubjects', () => ({teacherSubjects: async () => [{slug: 'math', ids: ['math']}]}))

const find = prisma.teacher.findMany as jest.Mock
const count = prisma.teacher.count as jest.Mock
const teacher = (id: string, price?: number) => ({
  id, categories: [], reviews: [], services: price == null ? [] : [{price, currency: 'BYN'}]
})

beforeEach(() => {
  jest.resetAllMocks()
  count.mockResolvedValueOnce(2).mockResolvedValueOnce(2)
  find.mockResolvedValueOnce([teacher('featured', 25)])
})

test('budget is inclusive, uses public BYN offers and keeps profiles without public offers', async () => {
  find.mockResolvedValueOnce([teacher('a', 30), teacher('b', 20)]).mockResolvedValueOnce([teacher('c'), teacher('d')])
  const result = await listTeachers(new URLSearchParams('subject=math&maxPrice=30'))
  const offer = {targetStudentId: null, currency: 'BYN', price: {lte: 30}}
  expect(find.mock.calls[0][0].select.services.where).toEqual(offer)
  expect(find.mock.calls[1][0].where.AND).toContainEqual({services: {some: offer}})
  expect(find.mock.calls[2][0].where.AND).toContainEqual({services: {none: {targetStudentId: null}}})
  expect(result.teachers.map(t => t.minPrice)).toEqual([25, 30, 20, null, null])
})

test('page spanning both groups takes only the remaining places from unpriced teachers', async () => {
  find.mockResolvedValueOnce([teacher('b', 20)]).mockResolvedValueOnce([teacher('c')])
  const result = await listTeachers(new URLSearchParams('page=2&limit=2'))
  expect(find.mock.calls[1][0]).toMatchObject({skip: 1, take: 2})
  expect(find.mock.calls[2][0]).toMatchObject({skip: 0, take: 1})
  expect(result.teachers.map(t => t.id)).toEqual(['b', 'c'])
  expect(result.pagination.total).toBe(5)
})
