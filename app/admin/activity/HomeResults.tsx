import { prisma } from '@/shared/prisma/prisma'
import { withoutSeed } from '@/shared/lib/siteActivity'
import { homeSplit } from '@/shared/lib/homeExperiment'
import styles from './activity.module.css'

const metrics = {
  catalog: 'Открыли каталог',
  notes: 'Создали конспект',
  quiz: 'Создали тест из документа',
  topic: 'Создали тест по теме',
  student: 'Зарегистрировались как ученик',
  teacher: 'Зарегистрировались как репетитор',
  booking: 'Записались на занятие',
}

export async function HomeResults() {
  const rows = await prisma.$queryRaw<{variant: string; action: string; total: bigint}[]>`
    WITH cohort AS (
      SELECT audience, min("createdAt") AS first_view
      FROM "SiteActivity" WHERE action = 'home1_view' AND ${withoutSeed}
        AND "createdAt" >= now() - interval '30 days'
      GROUP BY audience
    )
    SELECT left(c.audience, 1) AS variant, s.action, count(DISTINCT c.audience) AS total
    FROM cohort c JOIN "SiteActivity" s ON s.audience = c.audience
    WHERE ${withoutSeed} AND s."createdAt" >= c.first_view AND s."createdAt" >= now() - interval '30 days'
      AND left(s.action,6) = 'home1_'
    GROUP BY 1,2
  `
  function count(group: string, action: string) {
    return Number(rows.find(r => r.variant === group && r.action === 'home1_' + action)?.total ?? 0)
  }
  const groups = ['a','b','c']
  const {a,b,c} = homeSplit()
  return <section className={styles.experiment}>
    <h2>Главная A/B/C · последние 30 дней</h2>
    <p>{b + c ? `Новые гости · A ${a}% · B ${b}% · C ${c}%` : 'Тест выключен'}. Каждое действие учитывается один раз на браузер после открытия главной. Фильтры журнала ниже относятся только к журналу.</p>
    <table>
      <thead><tr><th>Гости</th><th>A · исходная</th><th>B · три задачи</th><th>C · подбор репетитора</th></tr></thead>
      <tbody>
        <tr><th>Открыли главную</th>{groups.map(g => <td key={g}>{count(g,'view')}</td>)}</tr>
        {Object.entries(metrics).map(([action,label]) => <tr key={action}>
          <th>{label}</th>
          {groups.map(g => {
            const total = count(g,'view')
            const value = count(g,action)
            return <td key={g}>{total ? value + ' · ' + (value / total).toLocaleString('ru-RU',{style:'percent',maximumFractionDigits:2}) : '—'}</td>
          })}
        </tr>)}
      </tbody>
    </table>
  </section>
}
