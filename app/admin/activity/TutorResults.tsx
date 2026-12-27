import { prisma } from '@/shared/prisma/prisma'
import { CAMPAIGN, interval } from '@/shared/lib/tutorTrial'
import styles from './activity.module.css'

type Totals = { arm: string; visitors: bigint; signups: bigint; mature: bigint; converted: bigint }
const percent = (p: number) => p.toLocaleString('ru-RU', {style:'percent', maximumFractionDigits:2})

export async function TutorResults() {
  const rows = await prisma.$queryRaw<Totals[]>`
    WITH cohort AS (
      SELECT audience, min("createdAt") AS entered FROM "SiteActivity"
      WHERE action = 'tab1_view' GROUP BY audience
    ), outcomes AS (
      SELECT c.audience, c.entered <= now() - interval '7 days' AS mature,
             count(s.id) > 0 AS registered
      FROM cohort c LEFT JOIN "SiteActivity" s ON c.audience = s.audience
        AND s.action IN ('tab1_email','tab1_yandex','tab1_telegram')
        AND s."createdAt" >= c.entered AND s."createdAt" < c.entered + interval '7 days'
      GROUP BY c.audience, c.entered
    )
    SELECT split_part(audience,'.',1) AS arm, count(*) AS visitors,
           count(*) FILTER (WHERE registered) AS signups,
           count(*) FILTER (WHERE mature) AS mature,
           count(*) FILTER (WHERE mature AND registered) AS converted
    FROM outcomes GROUP BY 1
  `
  return <section className={styles.experiment}>
    <h2>Для репетиторов · A/B 50/50 · Директ № {CAMPAIGN}</h2>
    <p>С начала теста. Один гость на браузер. Регистрация репетитора через email, Яндекс или Telegram за 7 дней после первого показа. В итоговую конверсию входят только гости, у которых прошли все 7 дней.</p>
    <table><thead><tr><th>Страница</th><th>Гости</th><th>Регистрации</th><th>Итог за 7 дней</th><th>Конверсия</th><th>95% интервал</th></tr></thead>
      <tbody>{['offer','lesson'].map(arm => {
        const row = rows.find(r => r.arm === arm)
        const n = Number(row?.mature ?? 0)
        const k = Number(row?.converted ?? 0)
        return <tr key={arm}><th>{arm === 'offer' ? 'A · Анкета' : 'B · Уроки'}</th>
          <td>{String(row?.visitors ?? 0)}</td><td>{String(row?.signups ?? 0)}</td>
          <td>{k} из {n}</td><td>{n ? <><meter min={0} max={1} value={k/n} aria-label={arm}/> {percent(k/n)}</> : '—'}</td>
          <td>{n ? interval(k,n).map(percent).join(' – ') : '—'}</td></tr>
      })}</tbody>
    </table>
  </section>
}
