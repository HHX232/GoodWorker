import { prisma } from '@/shared/prisma/prisma'
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '../../../../auth'

// GET /api/student/errors?sort=time|freq&limit=50 or ?sort=progress&lang=ru
export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { searchParams } = new URL(req.url)
    const sort = searchParams.get('sort') ?? 'time'
    const limit = Math.min(Number(searchParams.get('limit') ?? '50'), 200)
    const studentId = session.user.id

    if (sort === 'progress') {
      if (session.user.role !== 'STUDENT') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      const lang = searchParams.get('lang') ?? 'ru'
      const locale = ['ru', 'en', 'zh', 'hi'].includes(lang) ? lang : 'ru'
      // The old frequency view expands every match (including duplicates across topics).
      // Here each record travels once. Mark truncated histories in the UI.
      const max = 500
      const rows = await prisma.studentError.findMany({
        where: { studentId },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: max + 1,
        select: {
          id: true,
          createdAt: true,
          description: true,
          fragment: true,
          isCorrection: true,
          categories: {
            select: {
              category: {
                select: {
                  id: true,
                  slug: true,
                  translations: {
                    where: { langCode: { in: [locale, 'ru'] } },
                    select: { name: true, langCode: true },
                  },
                },
              },
            },
          },
        },
      })
      const entries = rows.slice(0, max).map(({ categories, ...entry }) => ({
        ...entry,
        categories: categories.map(({ category: c }) => ({
          id: c.id,
          name:
            c.translations.find((tr) => tr.langCode === locale)?.name ?? c.translations[0]?.name ?? c.slug,
        })),
      }))
      return NextResponse.json(
        { entries, truncated: rows.length > max },
        { headers: { 'Cache-Control': 'private, no-store' } },
      )
    }

    const errors = await prisma.studentError.findMany({
      where: { studentId },
      orderBy: { createdAt: 'desc' },
      take: sort === 'time' ? limit : undefined,
      include: {
        categories: {
          include: {
            category: {
              include: { translations: { where: { langCode: 'ru' } } },
            },
          },
        },
      },
    })

    if (sort === 'time') {
      const result = errors.map(e => ({
        id: e.id,
        createdAt: e.createdAt.toISOString(),
        description: e.description,
        fragment: e.fragment,
        sourceType: e.sourceType,
        sourceId: e.sourceId,
        categories: e.categories.map(c => ({
          id: c.categoryId,
          name: c.category.translations[0]?.name ?? c.category.slug,
        })),
      }))
      return NextResponse.json({ sort: 'time', errors: result })
    }

    // sort === 'freq': group by category, return categories sorted by count
    interface CatAgg {
      name: string
      count: number
      lastSeen: string
      errors: { id: string; createdAt: string; description: string | null; fragment: string | null }[]
    }
    const catMap: Record<string, CatAgg> = {}
    for (const e of errors) {
      for (const c of e.categories) {
        const name = c.category.translations[0]?.name ?? c.category.slug
        if (!catMap[c.categoryId]) {
          catMap[c.categoryId] = { name, count: 0, lastSeen: e.createdAt.toISOString(), errors: [] }
        }
        catMap[c.categoryId].count++
        if (e.createdAt.toISOString() > catMap[c.categoryId].lastSeen) {
          catMap[c.categoryId].lastSeen = e.createdAt.toISOString()
        }
        catMap[c.categoryId].errors.push({
          id: e.id,
          createdAt: e.createdAt.toISOString(),
          description: e.description,
          fragment: e.fragment,
        })
      }
    }

    const categories = Object.entries(catMap)
      .map(([id, v]) => ({ id, ...v }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit)

    return NextResponse.json({ sort: 'freq', categories })
  } catch {
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
