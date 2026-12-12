import {cache} from 'react'
import {prisma} from '@/shared/prisma/prisma'
import {listedTeacher} from '@/shared/lib/listedTeacher'

const titles = new Map(Object.entries({
  mathematics: 'по математике', english: 'по английскому языку', physics: 'по физике',
  programming: 'по программированию', chess: 'по шахматам', russian: 'по русскому языку',
  'computer-science': 'по информатике', 'elementary-school': 'для начальных классов',
  german: 'по немецкому языку', biology: 'по биологии', chemistry: 'по химии',
  polish: 'по польскому языку', 'social-studies': 'по обществознанию',
  history: 'по истории', french: 'по французскому языку', 'other-subject': 'по другим предметам',
}))

// Root subjects and their subtopics share one catalog page. Programming also has a dedicated entry.
export const teacherSubjects = cache(async () => {
  const categories = await prisma.category.findMany({
    select: {id: true, slug: true, parentId: true,
      translations: {where: {langCode: 'ru'}, select: {name: true}}},
  })
  const roots = categories.filter(c => !c.parentId)
  const keys = new Set([...titles.keys(), ...roots.map(c => c.slug === 'math' ? 'mathematics' : c.slug)])
  return Array.from(keys, key => {
    const slug = key === 'mathematics' ? 'math' : key
    const names = new Set([slug, key])
    if (slug === 'programming') {
      for (const name of ['programming-basics', 'algorithms', 'data-structures', 'web-development', 'cs-functions']) names.add(name)
    }
    const ids = new Set(categories.filter(c => names.has(c.slug)).map(c => c.id))
    for (const id of ids) {
      for (const c of categories) if (c.parentId === id) ids.add(c.id)
    }
    const name = roots.find(c => c.slug === key)?.translations[0]?.name ?? key
    const title = titles.has(key) ? `Репетиторы ${titles.get(key)} онлайн` : `${name} — репетиторы онлайн`
    return {slug, title, ids: [...ids]}
  })
})

export const activeSubjects = cache(async () => {
  const [subjects, used] = await Promise.all([
    teacherSubjects(),
    prisma.category.findMany({
      where: {teachers: {some: {teacher: {...listedTeacher, isBanned: false}}}},
      select: {id: true},
    }),
  ])
  const visible = new Set(used.map(c => c.id))
  return subjects.filter(s => s.ids.some(id => visible.has(id))).map(({slug, title}) => ({slug, title}))
})
