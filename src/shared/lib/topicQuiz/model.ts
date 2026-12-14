export const subjects = {
  matem: {name: 'Математика', slug: 'math'},
  fizika: {name: 'Физика', slug: 'physics'},
  istoriya: {name: 'История', slug: 'history'},
  rus_yaz: {name: 'Русский язык', slug: 'russian'}
} as const

export const levels = {easy: 'Базовый', medium: 'Средний', hard: 'Сложный'} as const
export type Level = keyof typeof levels
export type Subject = keyof typeof subjects
export type Question = {text: string; options: string[]; answer: number; why: string}
export type Test = {topic: string; subject: string; level: Level; questions: Question[]}

export const questionCount = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 5 && n <= 50
export function cleanTopic(value: unknown) {
  if (typeof value !== 'string') return ''
  const topic = value.trim().replace(/\s+/gu, ' ')
  return topic.length >= 2 && topic.length <= 120 && /[\p{L}\p{N}]/u.test(topic) ? topic : ''
}
export function config(input: unknown) {
  if (!input || typeof input !== 'object') return
  const {topic: raw, level, count, language} = input as Record<string, unknown>
  const topic = cleanTopic(raw)
  if (!topic || typeof level !== 'string' || !Object.hasOwn(levels, level) || !questionCount(count)) return
  return {
    topic,
    level: level as Level,
    count,
    language: typeof language === 'string' && ['ru', 'zh', 'hi', 'en'].includes(language) ? language : 'ru'
  }
}
export type Config = NonNullable<ReturnType<typeof config>>
export type Stage = 'plan' | 'draft' | 'check'
export type SaveState = 'guest' | 'pending' | 'saving' | 'saved' | 'quota' | 'access' | 'failed' | 'login'
