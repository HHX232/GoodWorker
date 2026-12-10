import { auth } from '../../../auth'
import { prisma } from '@/shared/prisma/prisma'
import { notFound } from 'next/navigation'

import { activityLabels as labels } from '@/shared/lib/activityLabels'

type EventRow = {id: bigint; createdAt: Date; action: string; userId: string | null}
type Total = {action: string; audience: string; campaign: string; total: bigint}

export default async function ActivityPage({searchParams}: {searchParams: Promise<{user?: string; category?: string}>}) {
  const session = await auth()
  if (session?.user?.role !== 'ADMIN') notFound()
  const params = await searchParams
  const user = params.user || null
  const category = Object.prototype.hasOwnProperty.call(labels, params.category ?? '') ? params.category : null
  const [events, totals] = await Promise.all([
    prisma.$queryRaw<EventRow[]>`
      SELECT id, "createdAt", action, "userId" FROM "SiteActivity"
      WHERE (${user}::text IS NULL OR "userId" = ${user})
      AND (${category ?? null}::text IS NULL OR action = ${category ?? null})
      ORDER BY id DESC LIMIT ${user ? 20 : 500}
    `,
    prisma.$queryRaw<Total[]>`
      SELECT action, audience, campaign, count(*) AS total FROM "SiteActivity"
      WHERE "createdAt" >= now() - interval '24 hours'
      AND (${user}::text IS NULL OR "userId" = ${user})
      GROUP BY action, audience, campaign ORDER BY action, total DESC
    `,
  ])
  return <main className="container">
    <a href="/admin">Вернуться в админку</a>
    <h1>Действия пользователей</h1>
    <h2>События за последние 24 часа</h2>
    <table><thead><tr><th>Действие</th><th>Версия страницы</th><th>Кампания</th><th>Количество</th></tr></thead>
      <tbody>{totals.map(row => <tr key={JSON.stringify([row.action,row.audience,row.campaign])}>
        <td>{labels[row.action]}</td><td>{({student:'Для учеников',teacher:'Для преподавателей'} as Record<string,string>)[row.audience] || '—'}</td>
        <td>{row.campaign || '—'}</td><td>{String(row.total)}</td>
      </tr>)}</tbody></table>
    <h2>{user ? 'Последние 20 действий пользователя' : 'Журнал последних 500 событий'}</h2>
    <form><label>ID пользователя <input name="user" defaultValue={user ?? ''} /></label> <label>Категория <select name="category" defaultValue={category ?? ''}><option value="">Все действия</option>{Object.entries(labels).map(([key,title]) => <option key={key} value={key}>{title}</option>)}</select></label> <button>Показать</button> <a href="/admin/activity">Все пользователи</a></form>
    {events.length === 0 && <p>Пока нет событий.</p>}
    <ol>{events.map(e => <li key={String(e.id)}>
      {e.createdAt.toLocaleString('ru-RU', {timeZone:'Europe/Minsk'})} · {labels[e.action]} · {e.userId
        ? <a href={'?user='+encodeURIComponent(e.userId)}>{e.userId}</a> : 'Гость'}
    </li>)}</ol>
  </main>
}
