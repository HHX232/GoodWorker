import { withoutSeed } from '@/shared/lib/siteActivity'
import { TutorResults } from './TutorResults'
import { HomeResults } from './HomeResults'
import { auth } from '../../../auth'
import { prisma } from '@/shared/prisma/prisma'
import styles from './activity.module.css'
import { Activity, ArrowLeft, ListFilter } from 'lucide-react'
import { notFound } from 'next/navigation'

import { activityLabels as labels } from '@/shared/lib/activityLabels'

type EventRow = {id: bigint; createdAt: Date; action: string; userId: string | null; campaign: string}
type Total = {action: string; audience: string; campaign: string; total: bigint}

export default async function ActivityPage({searchParams}: {searchParams: Promise<{user?: string; category?: string; tag?: string}>}) {
  const session = await auth()
  if (session?.user?.role !== 'ADMIN') notFound()
  const params = await searchParams
  const user = typeof params.user === 'string' ? params.user.trim() || null : null
  const category = Object.prototype.hasOwnProperty.call(labels, params.category ?? '') ? params.category : null
  const tag = typeof params.tag === 'string' ? params.tag.trim().slice(0, 130) : ''
  const [events, totals] = await Promise.all([
    prisma.$queryRaw<EventRow[]>`
      SELECT id, "createdAt", action, "userId", campaign FROM "SiteActivity"
      WHERE (${user}::text IS NULL OR "userId" = ${user})
      AND ${withoutSeed}
      AND (${tag}::text = '' OR strpos(lower(campaign), lower(${tag}::text)) > 0)
      AND left(action,6) <> 'home1_' AND left(action,5) <> 'tab1_'
      AND (${category ?? null}::text IS NULL OR action = ${category ?? null})
      ORDER BY id DESC LIMIT ${user ? 20 : 500}
    `,
    prisma.$queryRaw<Total[]>`
      SELECT action, audience, campaign, count(*) AS total FROM "SiteActivity"
      WHERE "createdAt" >= now() - interval '24 hours'
      AND (${user}::text IS NULL OR "userId" = ${user})
      AND ${withoutSeed}
      AND (${tag}::text = '' OR strpos(lower(campaign), lower(${tag}::text)) > 0)
      AND left(action,6) <> 'home1_' AND left(action,5) <> 'tab1_'
      AND (${category ?? null}::text IS NULL OR action = ${category ?? null})
      GROUP BY action, audience, campaign ORDER BY action, total DESC
    `,
  ])
  const count = totals.reduce((sum, row) => sum + Number(row.total), 0)
  return <main className={styles.page}>
    <a className={styles.back} href="/admin"><ArrowLeft size={16}/> Админка</a>
    <header className={styles.header}><div><Activity size={26}/><h1>Журнал действий</h1></div>
      <p>Конспекты, регистрации, анкеты и занятия. Считаются события, включая повторные действия.</p>
    </header>
    <TutorResults />
    <HomeResults />
    <form className={styles.filters} key={JSON.stringify([user,category,tag])}>
      <label>Пользователь<input name="user" placeholder="ID пользователя" defaultValue={user ?? ''}/></label>
      <label>Категория<select name="category" defaultValue={category ?? ''}><option value="">Все действия</option>{Object.entries(labels).map(([key,title]) => <option key={key} value={key}>{title}</option>)}</select></label>
      <label>Кампания или UTM Content<input name="tag" placeholder="Например, notes_mix_02" maxLength={130} defaultValue={tag}/></label>
      <button><ListFilter size={16}/> Применить</button>
      {(user || category || tag) && <a href="/admin/activity">Сбросить</a>}
    </form>
    <div className={styles.grid}><section className={styles.panel}>
      <header><h2>Последние события</h2><small>До {user ? 20 : 500} записей · Минск</small></header>
      {events.length === 0 && <p className={styles.empty}>По выбранным условиям событий пока нет.</p>}
      <ol>{events.map(e => <li key={String(e.id)}>
        <time dateTime={e.createdAt.toISOString()}>{e.createdAt.toLocaleDateString('ru-RU',{timeZone:'Europe/Minsk',day:'2-digit',month:'2-digit'})}<br/>{e.createdAt.toLocaleTimeString('ru-RU',{timeZone:'Europe/Minsk'})}</time>
        <div><strong>{labels[e.action] ?? e.action}</strong>{e.userId ? <a href={'?'+new URLSearchParams({user:e.userId,tag,...(category ? {category} : {})})}>{e.userId}</a> : <small>Гость</small>}{e.campaign && <small>{e.campaign.replace('|',' · ')}</small>}</div>
      </li>)}</ol>
    </section><aside className={styles.summary}><small>За последние 24 часа</small><b>{count.toLocaleString('ru-RU')}</b><h2>Всего событий</h2>
      {totals.map(row => <div className={styles.metric} key={JSON.stringify([row.action,row.audience,row.campaign])}><div>{labels[row.action] ?? row.action}<small>{[row.audience === 'student' ? 'Для учеников' : row.audience === 'teacher' ? 'Для преподавателей' : '',row.campaign && 'Кампания '+row.campaign.replace('|',' · ')].filter(Boolean).join(' · ')}</small></div><strong>{String(row.total)}</strong></div>)}
    </aside></div>
  </main>
}
