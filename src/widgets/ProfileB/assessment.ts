import {useQuery} from '@tanstack/react-query'
import {getDisplayName} from '@/shared/utils/transliterate'
import {rosterText} from './rosterText'

export interface StudentProgress {
  id: string
  name: string
  nameTransliterated: string | null
  avatarUrl: string | null
  schoolGrade: number | null
  courseNumber: number | null
  attempts: {title: string; date: string; percent: number}[]
  submitted: number
  assigned: number
  lessons: number
  sharedMs: number
}

export function useAssessments(teacherId: string) {
  return useQuery<StudentProgress[]>({
    queryKey: ['profileB', 'assessments', teacherId],
    queryFn: async ({signal}) => {
      const result = await fetch('/api/statistics/' + encodeURIComponent(teacherId) + '/assessments', {signal})
      if (!result.ok) throw new Error('Unable to load assessments')
      return result.json()
    },
    staleTime: 30_000
  })
}

export const studentName = (s: StudentProgress, locale: string) => getDisplayName(s.name, locale, s.nameTransliterated)
export const average = (s: StudentProgress) =>
  s.attempts.length ? Math.round(s.attempts.reduce((sum, a) => sum + a.percent, 0) / s.attempts.length) + '%' : '—'

export function studentSummary(s: StudentProgress, locale: string) {
  const t = rosterText(locale)
  return [
    [t('lessons'), s.lessons + ' · ' + Math.round(s.sharedMs / 60000) + ' ' + t('min')],
    [t('submitted'), s.submitted + ' / ' + s.assigned],
    [t('average'), average(s)]
  ]
}

// Plain printable document, without external assets, scripts or account identifiers.
export function downloadReport(s: StudentProgress, locale: string) {
  const t = rosterText(locale)
  const name = studentName(s, locale)
  const doc = document.implementation.createHTMLDocument(name + ' · GoodWorker')
  doc.documentElement.lang = locale
  const meta = doc.createElement('meta')
  meta.setAttribute('charset', 'utf-8')
  doc.head.prepend(meta)
  function add(parent: HTMLElement, tag: string, value = '') {
    const node = doc.createElement(tag)
    node.textContent = value
    parent.append(node)
    return node
  }
  add(
    doc.head,
    'style',
    'body{max-width:760px;margin:3rem auto;padding:0 20px;font:16px/1.5 system-ui;color:#19172b}strong{color:#5135cc}table{width:100%;border-collapse:collapse;text-align:left}th,td{padding:10px 0;border-bottom:1px solid #ddd}td:nth-child(2){overflow-wrap:anywhere;padding:0 16px}th:last-child,td:last-child{text-align:right}tr{break-inside:avoid}'
  )
  add(doc.body, 'strong', 'GoodWorker · ' + t('report') + ' · ' + new Date().toLocaleDateString(locale))
  add(doc.body, 'h1', name)
  for (const [label, value] of studentSummary(s, locale)) add(doc.body, 'p', label + ' — ' + value)
  add(doc.body, 'h2', t('results'))
  add(doc.body, 'p', s.attempts.length ? t('recent') : t('emptyResults'))
  if (s.attempts.length) {
    const table = add(doc.body, 'table')
    const row = add(table, 'tr')
    for (const label of [t('date'), t('title'), t('score')]) add(row, 'th', label)
    for (const attempt of s.attempts) {
      const entry = add(table, 'tr')
      add(entry, 'td', new Date(attempt.date).toLocaleDateString(locale))
      add(entry, 'td', attempt.title)
      add(entry, 'td', attempt.percent + '%')
    }
  }
  const link = document.createElement('a')
  link.download = 'GoodWorker-' + name.replace(/[^\p{L}\p{M}\d-]+/gu, '-').slice(0, 60) + '.html'
  link.href = URL.createObjectURL(
    new Blob(['<!doctype html>', doc.documentElement.outerHTML], {type: 'text/html;charset=utf-8'})
  )
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
