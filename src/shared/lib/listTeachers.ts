import {catalogPrices} from './catalogPrices'
import {teacherSubjects} from '@/shared/lib/seo/teacherSubjects'
import {listedTeacher} from '@/shared/lib/listedTeacher'
import {prisma} from '@/shared/prisma/prisma'
import {resolveTeacherCategories} from '@/shared/utils/resolveRootCategory'
import type {Prisma} from '@prisma/client'

const CATEGORY_SELECT = {
  select: {
    category: {
      select: {
        id: true,
        slug: true,
        translations: {select: {langCode: true, name: true}},
        parent: {
          select: {
            id: true,
            slug: true,
            translations: {select: {langCode: true, name: true}},
            parent: {
              select: {
                id: true,
                slug: true,
                translations: {select: {langCode: true, name: true}}
              }
            }
          }
        }
      }
    }
  }
}

// Composite ranking used only by sort=score (the "Учителя на платформе"
// leaderboard): raw student count would let one lucky early teacher dominate
// forever, so it's blended with rating quality and how much their content
// (posts/roadmaps) actually gets seen. Views are log-scaled because view
// counts run into the thousands while students/ratings are single digits —
// without dampening, views alone would decide the ranking.
const SCORE_WEIGHTS = {students: 10, rating: 3, views: 4, vip: 5}

function computeScore(t: {
  isVip: boolean
  avgRating: number | null
  reviewsCount: number
  totalViews: number
  _count: {students: number}
}): number {
  const weightedRating = t.avgRating !== null ? t.avgRating * t.reviewsCount : 0
  const viewsScore = Math.log10(1 + t.totalViews)
  return (
    t._count.students * SCORE_WEIGHTS.students +
    weightedRating * SCORE_WEIGHTS.rating +
    viewsScore * SCORE_WEIGHTS.views +
    (t.isVip ? SCORE_WEIGHTS.vip : 0)
  )
}

// Editorial pins in their display order. Names are not unique.
const featuredTeacherIds = [
  '321fac15-e937-4a2d-945b-a60104df5d4d', // Дарья
  '4aa16444-5ecd-4c33-bc49-ac7eee22e2da', // Маргарита
  '8714f4ff-7364-4866-92ef-2a3c12342518', // Елена Михайловна
  '87a55e27-3cdb-4bdf-b600-a062d8fd9a66', // Ирина
  'c95d2f4f-a798-413b-b6d2-d29f8dc56e97', // Юрий Попко
  'dc6d9f3f-c9a8-4662-8334-b28d0db6c0fe', // Вероника
]

export async function listTeachers(searchParams: URLSearchParams) {
  const page = Math.max(1, Number(searchParams.get('page') ?? 1))
  const limit = Math.min(20, Math.max(1, Number(searchParams.get('limit') ?? 12)))
  const search = searchParams.get('search') ?? ''
  const categoryIds = searchParams.getAll('categoryId').filter(Boolean)
  const languages = searchParams.getAll('languages').filter(Boolean)
  const maxPrice = Number(searchParams.get('maxPrice'))
  const sort = searchParams.get('sort') ?? 'default'

  const where: Prisma.TeacherWhereInput = {...listedTeacher, isBanned: false}

  const words = search.trim().split(/\s+/).filter(Boolean).slice(0, 8)
  if (words.length) {
    where.AND = words.map(word => {
      const match = {contains: word.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive'} as const
      const topic = {translations: {some: {name: match}}}
      const category = {OR: [topic, {parent: topic}, {parent: {parent: topic}}]}
      return {OR: [
        {name: match}, {nameTransliterated: match}, {bio: match},
        {categories: {some: {category}}},
        {services: {some: {targetStudentId: null, isPersonal: false,
          OR: [{title: match}, {description: match}, {category}]}}},
      ]}
    })
  }

  const slug = searchParams.get('subject')
  if (slug) {
    const subject = (await teacherSubjects()).find(item => item.slug === slug)
    where.categories = {some: {categoryId: {in: subject?.ids ?? []}}}
  } else if (categoryIds.length) {
    const selected = {in: categoryIds}
    where.categories = {some: {OR: [
      {categoryId: selected}, {category: {parentId: selected}}, {category: {parent: {parentId: selected}}}
    ]}}
  }

  if (languages.length) {
    where.languages = {hasSome: languages}
  }

  // Use only publicly bookable services. Never compare raw amounts in different currencies.
  const publicOffer = {targetStudentId: null}
  const budget = Number.isFinite(maxPrice) && maxPrice > 0
  const matchingOffer = budget ? {...publicOffer, currency: 'BYN', price: {lte: maxPrice}} : publicOffer
  const withOffer = {services: {some: matchingOffer}}
  const withoutOffer = {services: {none: publicOffer}}
  if (budget) where.OR = [withOffer, withoutOffer]

  const baseSelect = {
    id: true,
    name: true,
    nameTransliterated: true,
    avatarUrl: true,
    isVip: true,
    pinnedInListUntil: true,
    lastSeenAt: true,
    languages: true,
    bio: true,
    categories: CATEGORY_SELECT,
    _count: {select: {posts: true, students: true}},
    reviews: {select: {stars: true}},
    services: {where: matchingOffer, select: {price: true, currency: true, duration: true}, orderBy: {price: 'asc' as const}}
  }
  const now = new Date()

  if (sort === 'score') {
    // Ranking depends on aggregates across every matching teacher, so it
    // can't be paginated at the DB level — fetch the whole matching set,
    // score in JS, then slice.
    const [all, total] = await Promise.all([
      prisma.teacher.findMany({
        where,
        select: {
          ...baseSelect,
          posts: {select: {viewCount: true}},
          roadmaps: {select: {_count: {select: {views: true}}}},
          students: {select: {linkedAt: true}}
        }
      }),
      prisma.teacher.count({where})
    ])

    const now = Date.now()
    const DAY_MS = 86400000
    const WEEK_MS = DAY_MS * 7

    const scored = all.map(({reviews, services, posts, roadmaps, categories, students, pinnedInListUntil, ...teacher}) => {
      const cheapest = services[0]
      const totalViews =
        posts.reduce((sum, p) => sum + p.viewCount, 0) +
        roadmaps.reduce((sum, r) => sum + r._count.views, 0)
      const avgRating = reviews.length ? reviews.reduce((sum, r) => sum + r.stars, 0) / reviews.length : null
      const reviewsCount = reviews.length
      // "Динамика" на публичном рейтинге — реальные данные о вступлении
      // учеников (linkedAt), а не косметика: newStudents30d — сколько
      // вступило за последние 30 дней (значение по умолчанию для бейджа),
      // trend — сколько всего было учеников на конец каждой из последних
      // 7 недель (кумулятивно, последняя точка = текущий _count.students).
      const linkedTimes = students.map(st => st.linkedAt.getTime())
      const newStudents30d = linkedTimes.filter(tm => now - tm <= 30 * DAY_MS).length
      const trend = Array.from({length: 7}, (_, i) => {
        const cutoff = now - (6 - i) * WEEK_MS
        return linkedTimes.filter(tm => tm <= cutoff).length
      })
      const isPinned = pinnedInListUntil !== null && pinnedInListUntil.getTime() > now
      const t = {
        ...teacher,
        isPinned,
        categories: resolveTeacherCategories(categories),
        avgRating,
        reviewsCount,
        prices: catalogPrices(services),
        minPrice: cheapest?.price ?? null,
        minPriceCurrency: cheapest?.currency ?? null,
        newStudents30d,
        trend
      }
      const score = computeScore({isVip: teacher.isVip, avgRating, reviewsCount, totalViews, _count: teacher._count})
      return {t, score, isPinned}
    })
    scored.sort((a, b) => {
      // Paid "закрепить в списке" — pinned-active teachers rank above
      // everyone else regardless of score, but still order among
      // themselves by score (not first-come-first-served).
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1
      return b.score - a.score
    })

    const start = (page - 1) * limit
    const mapped = scored.slice(start, start + limit).map(({t}) => t)

    return {
      teachers: mapped,
      pagination: {page, limit, total, totalPages: Math.ceil(total / limit)}
    }
  }

  // Partition before pagination so even a featured teacher without a price
  // follows every public offer, including those on subsequent pages.
  const pinnedWhere: Prisma.TeacherWhereInput = {AND: [where, withOffer, {OR: [{id: {in: featuredTeacherIds}}, {pinnedInListUntil: {gt: now}}]}]}
  const restWhere: Prisma.TeacherWhereInput = {AND: [where, withOffer, {id: {notIn: featuredTeacherIds}}, {OR: [{pinnedInListUntil: null}, {pinnedInListUntil: {lte: now}}]}]}
  const unpricedWhere: Prisma.TeacherWhereInput = {AND: [where, withoutOffer]}
  const [pinnedAll, restTotal, unpricedTotal] = await Promise.all([
    prisma.teacher.findMany({where: pinnedWhere, orderBy: [{pinnedInListUntil: 'desc'}, {id: 'asc'}], select: baseSelect}),
    prisma.teacher.count({where: restWhere}),
    prisma.teacher.count({where: unpricedWhere})
  ])

  const rank = (id: string) => {
    const index = featuredTeacherIds.indexOf(id)
    return index < 0 ? featuredTeacherIds.length : index
  }
  pinnedAll.sort((a, b) => rank(a.id) - rank(b.id))
  const total = pinnedAll.length + restTotal + unpricedTotal
  const start = (page - 1) * limit
  const end = start + limit

  const teachers = pinnedAll.slice(start, end)
  const groups = [
    {filter: restWhere, offset: pinnedAll.length, count: restTotal},
    {filter: unpricedWhere, offset: pinnedAll.length + restTotal, count: unpricedTotal}
  ]
  for (const {filter, offset, count} of groups) {
    if (!count || end <= offset || start >= offset + count) continue
    teachers.push(...await prisma.teacher.findMany({
      where: filter,
      skip: Math.max(0, start - offset),
      take: limit - teachers.length,
      orderBy: [{isVip: 'desc'}, {createdAt: 'desc'}, {id: 'asc'}],
      select: baseSelect
    }))
  }

  const mapped = teachers.map(({reviews, services, categories, pinnedInListUntil, ...teacher}) => {
    const cheapest = services[0]
    return {
      ...teacher,
      isPinned: featuredTeacherIds.includes(teacher.id) || (pinnedInListUntil !== null && pinnedInListUntil > now),
      categories: resolveTeacherCategories(categories),
      avgRating: reviews.length ? reviews.reduce((sum, r) => sum + r.stars, 0) / reviews.length : null,
      reviewsCount: reviews.length,
      prices: catalogPrices(services),
      minPrice: cheapest?.price ?? null,
      minPriceCurrency: cheapest?.currency ?? null
    }
  })

  return {
    teachers: mapped,
    pagination: {page, limit, total, totalPages: Math.ceil(total / limit)}
  }
}
