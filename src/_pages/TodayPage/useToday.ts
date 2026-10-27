'use client'

import {
  buildStudentDay, buildTeacherDay, isPartial, localDateKey,
  type StudentRaw, type TeacherRaw, type TodayDay, type TodayRole,
} from '@/shared/lib/today/todayModel'
import type { CalendarEvent, CalendarTask, LessonPlan } from '@/shared/types/Calendar/calendar.types'
import { nanoid } from 'nanoid'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { toast } from 'sonner'

type Calendar = { events: CalendarEvent[]; tasks: CalendarTask[] }

async function getJson(url: string) {
  const r = await fetch(url, { cache: 'no-store' })
  if (!r.ok) throw new Error(String(r.status))
  return r.json()
}
/** Источник, который не ответил, → null: лента строится из остальных. */
const pick = <D, T>(url: string, get: (d: D) => T): Promise<T | null> => getJson(url).then(d => get(d as D)).catch(() => null)

// Живое «сейчас» с точностью до минуты: проверка раз в секунду, перерисовка — только когда сменилась минута.
const subscribeTick = (cb: () => void) => {
  const id = setInterval(cb, 1000)
  return () => clearInterval(id)
}
const minuteSnapshot = () => Math.floor(Date.now() / 60000)
export function useNow(): Date | null {
  const minute = useSyncExternalStore(subscribeTick, minuteSnapshot, () => 0)
  return useMemo(() => (minute ? new Date(minute * 60000) : null), [minute])
}

async function loadTeacher(): Promise<TeacherRaw> {
  const [calendar, students, homeworks, deadlines] = await Promise.all([
    pick('/api/teacher/calendar', (d: { events?: CalendarEvent[]; tasks?: CalendarTask[] }) => ({ events: d.events ?? [], tasks: d.tasks ?? [] })),
    pick('/api/teacher/students', (d: { students: TeacherRaw['students'] }) => d.students ?? []),
    pick('/api/homework', (d: { homeworks: TeacherRaw['homeworks'] }) => d.homeworks ?? []),
    pick('/api/tutor-files/deadlines', (d: { deadlines: TeacherRaw['deadlines'] }) => d.deadlines ?? []),
  ])
  return { calendar, students, homeworks, deadlines }
}

async function loadStudent(): Promise<StudentRaw> {
  // уроки из календарей репетиторов — с начала прошлого месяца: хватает и для ленты (листание дней), и для точек мини-календаря
  const now = new Date()
  const from = localDateKey(new Date(now.getFullYear(), now.getMonth() - 1, 1))
  const [calendar, plans, homeworks, deadlines] = await Promise.all([
    pick('/api/student/calendar', (d: { events?: CalendarEvent[] }) => ({ events: d.events ?? [] })),
    pick(`/api/today/plans?date=${from}`, (d: NonNullable<StudentRaw['plans']>) => d),
    pick('/api/homework/mine', (d: { homeworks: StudentRaw['homeworks'] }) => d.homeworks ?? []),
    pick('/api/tutor-files/deadlines/mine', (d: { deadlines: StudentRaw['deadlines'] }) => d.deadlines ?? []),
  ])
  return { calendar, plans, homeworks, deadlines }
}

export function useToday(role: TodayRole, date?: string) {
  const t = useTranslations('today')
  const now = useNow()
  const [raw, setRaw] = useState<TeacherRaw | StudentRaw | null>(null)
  const [loading, setLoading] = useState(true)

  const queue = useRef<Promise<unknown>>(Promise.resolve())

  const load = useCallback(async () => {
    setLoading(true)
    setRaw(await (role === 'teacher' ? loadTeacher() : loadStudent()))
    setLoading(false)
  }, [role])

  useEffect(() => { void load() }, [load])

  const day: TodayDay | null = useMemo(() => {
    if (!raw || !now) return null
    return role === 'teacher' ? buildTeacherDay(raw as TeacherRaw, now, date) : buildStudentDay(raw as StudentRaw, now, date)
  }, [raw, now, role, date])

  const partialError = !!raw && isPartial(raw)

  const setCalendar = (fn: (c: Calendar) => Calendar) =>
    setRaw(r => {
      const cal = (r as TeacherRaw | null)?.calendar
      return cal ? { ...(r as TeacherRaw), calendar: fn(cal) } : r
    })

  // Записи календаря идут по очереди: другого API нет, а POST пишет календарь целиком —
  // две параллельные правки затёрли бы друг друга. Перед POST читаем свежий календарь.
  const writeCalendar = (mutate: (c: Calendar) => Calendar): Promise<Calendar> => {
    const run = queue.current.then(async () => {
      const fresh = await getJson('/api/teacher/calendar')
      const next = mutate({ events: fresh.events ?? [], tasks: fresh.tasks ?? [] })
      const r = await fetch('/api/teacher/calendar', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(next),
      })
      if (!r.ok) throw new Error(String(r.status))
      return next
    })
    queue.current = run.catch(() => {})
    return run
  }

  const toggleTask = async (taskId: string) => {
    const task = (raw as TeacherRaw | null)?.calendar?.tasks?.find(x => x.id === taskId)
    if (role !== 'teacher' || !task) return
    const flip = (completed: boolean) => (c: Calendar) => ({ ...c, tasks: c.tasks.map(x => (x.id === taskId ? { ...x, completed } : x)) })
    setCalendar(flip(!task.completed)) // сразу, без ожидания сервера
    try {
      await writeCalendar(flip(!task.completed))
    } catch {
      setCalendar(flip(task.completed))
      toast.error(t('taskSaveError'))
    }
  }

  /** true — план записан; false — нет (модалка остаётся с несохранёнными правками). */
  const savePlan = async (eventId: string, plan: LessonPlan): Promise<boolean> => {
    const withPlan = (c: Calendar) => ({ ...c, events: c.events.map(e => (e.id === eventId ? { ...e, lessonPlan: plan } : e)) })
    try {
      await writeCalendar(c => {
        // урок успели удалить в календаре — молча «сохранить» в пустоту нельзя
        if (!c.events.some(e => e.id === eventId)) throw new Error('EVENT_GONE')
        return withPlan(c)
      })
      setCalendar(withPlan)
      toast.success(t('planSaved'))
      return true
    } catch {
      toast.error(t('planSaveError'))
      return false
    }
  }

  /** Новое дело в календарь репетитора; true — записано. */
  const addTask = async (task: Omit<CalendarTask, 'id'>): Promise<boolean> => {
    const add = (c: Calendar) => ({ ...c, tasks: [...c.tasks, { ...task, id: nanoid() }] })
    try {
      const next = await writeCalendar(add)
      setCalendar(() => next)
      return true
    } catch {
      toast.error(t('taskSaveError'))
      return false
    }
  }

  // повтор ждёт записи из очереди, иначе свежая загрузка вернула бы старое состояние галочек
  const retry = async () => {
    await queue.current
    await load()
  }

  return { day, now, loading, partialError, retry, toggleTask, savePlan, addTask }
}
