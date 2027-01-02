'use client'

import {useState} from 'react'
import {useSession} from 'next-auth/react'
import {useLocale, useTranslations} from 'next-intl'
import {useQuery} from '@tanstack/react-query'
import {CheckCircle2, ChevronDown, CircleAlert} from 'lucide-react'
import {PostRecs} from '@/shared/ui/Stats/StudentErrorsWidget/StudentErrorsList'
import {useCopy} from './copy'
import {progress, type Mistake, type RangeDays, type Topic} from './mistakeModel'
import s from './Mistakes.module.scss'

const labels = {
  28: ['4 недели', '4 weeks', '4 हफ़्ते', '4 周'],
  84: ['12 недель', '12 weeks', '12 हफ़्ते', '12 周'],
  all: ['Всё время', 'All time', 'सभी', '全部'],
  topics: ['По темам', 'By topic', 'विषय के अनुसार', '按主题'],
  errors: ['Ошибки', 'Mistakes', 'गलतियाँ', '错误'],
  fixes: ['Исправления', 'Corrections', 'सुधार', '纠正'],
  days: ['Дней с ошибками', 'Days with mistakes', 'गलतियों वाले दिन', '出错天数'],
  unknown: ['Без темы', 'Uncategorized', 'बिना विषय', '未分类'],
  empty: [
    'За этот период записей нет.',
    'No entries for this period.',
    'इस अवधि में कोई रिकॉर्ड नहीं है।',
    '此时段没有记录。'
  ],
  start: [
    'Здесь появятся ошибки из тестов и занятий.',
    'Mistakes from tests and lessons will appear here.',
    'टेस्ट और कक्षाओं की गलतियाँ यहाँ दिखेंगी।',
    '这里会显示测试和课程中的错误。'
  ],
  single: ['Ошибка', 'Mistake', 'गलती', '错误'],
  corrected: ['Исправление', 'Correction', 'सुधार', '纠正'],
  fail: ['Не удалось загрузить ошибки.', 'Could not load mistakes.', 'गलतियाँ लोड नहीं हुईं।', '无法加载错误。'],
  recent: [
    'Показаны только последние 500 записей.',
    'Only the latest 500 entries are shown.',
    'केवल नवीनतम 500 रिकॉर्ड दिखाए गए हैं।',
    '仅显示最近 500 条记录。'
  ],
  overlap: [
    'Одна запись может относиться к нескольким темам.',
    'An entry can cover several topics.',
    'एक रिकॉर्ड कई विषयों में आ सकता है।',
    '一条记录可能涉及多个主题。'
  ]
} as const
function useText() {
  const index = ['ru', 'en', 'hi', 'zh'].indexOf(useLocale())
  return (key: keyof typeof labels) => labels[key][index] ?? labels[key][1]
}
function Examples({entries, topic}: {entries: Mistake[]; topic?: Topic}) {
  const c = useCopy(),
    l = useText(),
    locale = useLocale()
  const [limit, setLimit] = useState(5)
  const format = new Intl.DateTimeFormat(locale, {dateStyle: 'medium', timeStyle: 'short'})
  return (
    <div className={s.examples}>
      {entries.slice(0, limit).map((entry) => (
        <article key={entry.id}>
          <div className={s.meta}>
            {entry.isCorrection ? (
              <span className={s.good}>
                <CheckCircle2 size={16} /> {l('corrected')}
              </span>
            ) : (
              <span>
                <CircleAlert size={16} /> {l('single')}
              </span>
            )}
            <time dateTime={entry.createdAt}>{format.format(new Date(entry.createdAt))}</time>
            {!topic && entry.categories.map((c) => <b key={c.id}>{c.name}</b>)}
          </div>
          {entry.description && <p>{entry.description}</p>}
          {entry.fragment && !entry.description?.includes(entry.fragment) && <blockquote>{entry.fragment}</blockquote>}
        </article>
      ))}
      {entries.length > limit && (
        <button type='button' className={s.more} onClick={() => setLimit((n) => n + 10)}>
          {c('more')}
        </button>
      )}
      {topic?.id && <PostRecs categoryId={topic.id} locale={locale} />}
    </div>
  )
}
function Summary({entries, range}: {entries: Mistake[]; range: RangeDays}) {
  const l = useText(),
    t = useTranslations('dashboard'),
    c = useCopy(),
    locale = useLocale()
  const [byTopic, setTopics] = useState(true)
  const [limit, setLimit] = useState(6)
  const [open, expand] = useState<string | null>(null)
  const {errors, corrections, topics, rows, buckets} = progress(entries, range, new Date())
  if (!rows.length) return <p className={s.empty}>{l('empty')}</p>
  const max = Math.max(1, ...buckets.flatMap((b) => [b.errors, b.corrections]))
  const format = new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    ...(range === 'all' &&
    buckets.some((b) => b.start.getUTCFullYear() !== buckets[buckets.length - 1].end.getUTCFullYear())
      ? {year: '2-digit'}
      : {})
  })
  return (
    <>
      <div className={s.overview}>
        <div className={s.totals}>
          <span>
            {l('errors')} <b>{errors}</b>
          </span>
          <span className={s.good}>
            {l('fixes')} <b>{corrections}</b>
          </span>
        </div>
        <div className={s.chart}>
          {buckets.map((b) => {
            const dates = format.formatRange(b.start, b.end)
            return (
              <div
                className={s.period}
                key={b.start.getTime()}
                aria-label={dates + ' · ' + l('errors') + ' ' + b.errors + ' · ' + l('fixes') + ' ' + b.corrections}
                role='img'
              >
                <div className={s.bars} aria-hidden>
                  {[b.errors, b.corrections].map((n, i) => (
                    <div key={i} style={{height: Math.round((n / max) * 54) + 'px'}}>
                      <b>{n}</b>
                    </div>
                  ))}
                </div>
                <small>{dates}</small>
              </div>
            )
          })}
        </div>
      </div>
      <div className={s.switches}>
        <button type='button' aria-pressed={byTopic} onClick={() => setTopics(true)}>
          {l('topics')}
        </button>
        <button type='button' aria-pressed={!byTopic} onClick={() => setTopics(false)}>
          {t('sortByTime')}
        </button>
      </div>
      {!byTopic ? (
        <Examples entries={rows} />
      ) : (
        <>
          {topics.slice(0, limit).map((topic) => (
            <div key={topic.id} className={s.topic}>
              <button
                type='button'
                aria-expanded={open === topic.id}
                onClick={() => expand(open === topic.id ? null : topic.id)}
              >
                <span className={s.title}>
                  <b>{topic.name || l('unknown')}</b>
                  <small>
                    {l('days')} · {topic.days.size}
                  </small>
                </span>
                <span className={s.counts}>
                  <span>
                    {l('errors')} <b>{topic.errors}</b>
                  </span>
                  <span className={s.good}>
                    {l('fixes')} <b>{topic.corrections}</b>
                  </span>
                </span>
                <ChevronDown size={18} />
              </button>
              {open === topic.id && <Examples entries={topic.entries} topic={topic} />}
            </div>
          ))}
          {topics.length > limit && (
            <button type='button' className={s.more} onClick={() => setLimit((n) => n + 10)}>
              {c('more')}
            </button>
          )}
          {rows.some((e) => e.categories.length > 1) && <small>{l('overlap')}</small>}
        </>
      )}
    </>
  )
}

export function Mistakes() {
  const l = useText(),
    locale = useLocale(),
    t = useTranslations('dashboard'),
    c = useCopy()
  const {data: session} = useSession()
  const [range, setRange] = useState<RangeDays>(28)
  const {data, isError, refetch} = useQuery<{entries: Mistake[]; truncated: boolean}>({
    queryKey: ['profileB', 'mistakes', session?.user?.id, locale],
    enabled: !!session?.user?.id,
    staleTime: 30000,
    retry: 1,
    queryFn: async ({signal}) => {
      const res = await fetch('/api/student/errors?sort=progress&lang=' + locale, {signal, cache: 'no-store'})
      if (!res.ok) throw Error('Mistakes unavailable')
      return res.json()
    }
  })
  return (
    <section className={s.wrap}>
      <header className={s.head}>
        <h2>{t('myErrors')}</h2>
        {!!data?.entries.length && (
          <div className={s.switches}>
            {([28, 84, 'all'] as const).map((days) => (
              <button key={days} type='button' onClick={() => setRange(days)} aria-pressed={range === days}>
                {l(days)}
              </button>
            ))}
          </div>
        )}
      </header>
      {isError ? (
        <p role='alert'>
          {l('fail')}{' '}
          <button type='button' className={s.more} onClick={() => void refetch()}>
            {c('retry')}
          </button>
        </p>
      ) : !data ? (
        <p aria-busy>{t('loading')}</p>
      ) : !data.entries.length ? (
        <p className={s.empty}>{l('start')}</p>
      ) : (
        <>
          {data.truncated && <small>{l('recent')}</small>}
          <Summary entries={data.entries} range={range} key={range} />
        </>
      )}
    </section>
  )
}
