// npx tsx src/shared/lib/today/todayModel.selfcheck.ts → "todayModel ok"
import assert from 'node:assert/strict'
import { buildStudentDay, buildTeacherDay, calendarPeriodProgress, isPartial, localDateKey } from './todayModel'

// «сейчас» — 26 октября 2026, 10:30 по местному времени
const now = new Date(2026, 9, 26, 10, 30)
const at = (d: number, h: number, m = 0) => new Date(2026, 9, d, h, m).toISOString()
const ev = (id: string, date: string, startTime: string, endTime: string, extra: object = {}) =>
  ({ id, title: id, date, startTime, endTime, color: 'purple' as const, ...extra })

assert.equal(localDateKey(now), '2026-10-26')
assert.equal(localDateKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05')

// урок сделан, если время окончания прошло или status==='completed'; отменённый в ленту не идёт
{
  const day = buildTeacherDay({
    calendar: { events: [
      ev('past', '2026-10-26', '09:00', '10:00'),
      ev('running', '2026-10-26', '10:00', '11:00'),
      ev('marked', '2026-10-26', '15:00', '16:00', { status: 'completed' }),
      ev('cancel', '2026-10-26', '12:00', '13:00', { status: 'cancelled' }),
      ev('tomorrow', '2026-10-27', '09:00', '10:00'),
    ], tasks: [] },
    students: [], homeworks: [], deadlines: [],
  }, now)
  const done = Object.fromEntries(day.items.map(i => [i.sourceId, i.done]))
  assert.deepEqual(done, { past: true, running: false, marked: true })
  assert.equal(day.items[0].id, 'lesson:past')
  assert.equal(day.items[0].href, undefined) // урок открывает модалку на месте, не ссылку
  assert.equal(day.doneCount, 2)
  assert.equal(day.totalCount, 3)
}

// Событие входит в сводку в каждый день диапазона, включая конечную дату.
{
  const range = ev('range', '2026-10-24', '12:00', '14:06', {endDate: '2026-11-16', status: 'scheduled'})
  const calendar = {events: [range, ev('previous', '2026-10-25', '11:00', '12:00')]}
  const teacher = {calendar: {...calendar, tasks: []}, students: [], homeworks: [], deadlines: []}
  const student = {calendar, plans: null, homeworks: [], deadlines: []}
  assert.deepEqual(buildTeacherDay(teacher, now, '2026-10-23').items, [])
  for (const day of ['2026-10-24', '2026-10-26', '2026-11-16']) {
    for (const view of [buildTeacherDay(teacher, now, day), buildStudentDay(student, now, day)]) {
      assert.deepEqual(view.items.map(item => item.id), ['lesson:range'])
      assert.deepEqual(view.items[0].period, {start: '2026-10-24', end: '2026-11-16'})
      assert.equal(view.items[0].done, false)
    }
  }
  assert.equal(buildTeacherDay(teacher, now).nextLessonStart, '12:00')
  assert.equal(buildTeacherDay(teacher, new Date(2026, 10, 16, 15)).items[0].done, true)
}

// задачи: на выбранный день + (только «сегодня») просроченные несделанные — первыми с overdue
{
  const tasks = [
    { id: 't-today', title: 'Сегодня', dueDate: '2026-10-26', completed: true,
      checklistItems: [{ id: 'a', text: 'раз', completed: true }, { id: 'b', text: 'два', completed: false }] },
    { id: 't-late', title: 'Хвост', dueDate: '2026-10-20', completed: false },
    { id: 't-late-done', title: 'Старое сделано', dueDate: '2026-10-20', completed: true },
    { id: 't-nodate', title: 'Без даты', completed: false },
  ]
  const day = buildTeacherDay({ calendar: { events: [ev('l', '2026-10-26', '08:00', '09:00')], tasks },
    students: [], homeworks: [], deadlines: [] }, now)
  assert.deepEqual(day.items.map(i => i.id), ['task:t-late', 'lesson:l', 'task:t-today'])
  assert.equal(day.items[0].overdue, true)
  assert.equal(day.items[0].href, undefined)
  assert.deepEqual(day.items[2].checklist, [{ text: 'раз', completed: true }, { text: 'два', completed: false }])
  assert.equal(day.items[2].done, true)

  // вчерашний день: просроченные хвосты не подмешиваются, задача на 20-е видна на 20-е
  const past = buildTeacherDay({ calendar: { events: [], tasks }, students: [], homeworks: [], deadlines: [] }, now, '2026-10-20')
  assert.deepEqual(past.items.map(i => i.id), ['task:t-late', 'task:t-late-done'])
  assert.equal(past.date, '2026-10-20')
}

// Многодневная задача видна на обеих границах и внутри периода.
{
  const task = { id: 'range', title: 'Подготовка', startDate: '2026-10-24', dueDate: '2026-10-28', completed: false }
  const archived = { ...task, id: 'archived', completed: true, archived: true }
  const raw = { calendar: { events: [], tasks: [task, archived] }, students: [], homeworks: [], deadlines: [] }
  for (const date of ['2026-10-24', '2026-10-26', '2026-10-28']) {
    const day = buildTeacherDay(raw, now, date)
    assert.deepEqual(day.items.map(item => item.id), ['task:range'])
    assert.deepEqual(day.items[0].period, { start: task.startDate, end: task.dueDate })
  }
  assert.equal(buildTeacherDay(raw, now, '2026-10-23').items.length, 0)
  assert.equal(buildTeacherDay(raw, now, '2026-10-29').items.length, 0)
}

{
  const period = { start: '2026-11-29', end: '2026-12-05' }
  assert.deepEqual(calendarPeriodProgress(period, '2026-11-28'), { elapsed: 0, total: 7 })
  assert.deepEqual(calendarPeriodProgress(period, '2026-12-01'), { elapsed: 2, total: 7 })
  assert.deepEqual(calendarPeriodProgress(period, '2026-12-05'), { elapsed: 6, total: 7 })
  assert.deepEqual(calendarPeriodProgress(period, '2026-12-06'), { elapsed: 7, total: 7 })
}

// репетитор: ДЗ на проверку (SUBMITTED — не сделано; REVIEWED сегодня — сделано), дедлайн папки сегодня
{
  const day = buildTeacherDay({ calendar: { events: [], tasks: [] }, students: [], deadlines: [
    { folderId: 'f-all', folderName: 'Эссе', deadline: at(26, 18), students: [{ submitted: true }, { submitted: true }] },
    { folderId: 'f-some', folderName: 'Лаба', deadline: at(26, 9), students: [{ submitted: true }, { submitted: false }] },
    { folderId: 'f-later', folderName: 'Потом', deadline: at(28, 9), students: [{ submitted: false }] },
  ], homeworks: [{ id: 'hw', title: 'Дроби', assignments: [
    { id: 'a1', status: 'SUBMITTED', student: { id: 's1', name: 'Аня' } },
    { id: 'a2', status: 'REVIEWED', reviewedAt: at(26, 8), student: { id: 's2', name: 'Боря' } },
    { id: 'a3', status: 'REVIEWED', reviewedAt: at(25, 8), student: { id: 's3', name: 'Вика' } },
    { id: 'a4', status: 'PENDING', student: { id: 's4', name: 'Гоша' } },
  ] }] }, now)
  const byId = Object.fromEntries(day.items.map(i => [i.id, i]))
  assert.deepEqual(Object.keys(byId).sort(), ['dl:f-all', 'dl:f-some', 'hw:a1', 'hw:a2'])
  assert.equal(byId['hw:a1'].done, false)
  assert.equal(byId['hw:a1'].person, 'Аня')
  assert.equal(byId['hw:a1'].href, '/homework/a1')
  assert.equal(byId['hw:a2'].done, true)
  assert.equal(byId['dl:f-all'].done, true)
  assert.equal(byId['dl:f-some'].done, false)
  assert.equal(byId['dl:f-some'].href, undefined) // срок открывается окном на странице
  // со временем (дедлайны 09:00, 18:00) — раньше, без времени (ДЗ) — в конце
  assert.deepEqual(day.items.map(i => i.id).slice(0, 2), ['dl:f-some', 'dl:f-all'])
}

// люди репетитора: с уроком сегодня первыми (по времени урока), затем по имени;
// план — ближайший урок с сегодняшнего дня вперёд, у которого есть lessonPlan; nextLessonStart — ближайший не начавшийся
{
  const plan = (subject: string) => ({ subject, summary: '', reviewSteps: [], activeSteps: [], upcomingSteps: [], generatedAt: '' })
  const day = buildTeacherDay({
    calendar: { tasks: [], events: [
      ev('old', '2026-10-20', '10:00', '11:00', { studentId: 'boris', lessonPlan: plan('прошлый') }),
      ev('b-late', '2026-10-30', '10:00', '11:00', { studentId: 'boris', lessonPlan: plan('позже') }),
      ev('b-near', '2026-10-28', '18:00', '19:00', { studentId: 'boris', lessonPlan: plan('ближайший') }),
      ev('b-noplan', '2026-10-27', '10:00', '11:00', { studentId: 'boris' }),
      ev('v-today', '2026-10-26', '17:00', '18:00', { studentId: 'vera', studentName: 'Вера' }),
      ev('a-today', '2026-10-26', '12:00', '13:00', { studentId: 'anna', studentName: 'Анна' }),
      ev('a-cancel', '2026-10-26', '11:00', '11:30', { studentId: 'anna', status: 'cancelled', lessonPlan: plan('отменён') }),
      ev('d-early', '2026-10-26', '09:00', '10:00', { studentId: 'dima' }),
    ] },
    students: [
      { id: 'zoya', name: 'Зоя' }, { id: 'boris', name: 'Борис Петров', avatarColor: '#EEE', avatarTextColor: '#333' },
      { id: 'vera', name: 'Вера' }, { id: 'anna', name: 'Анна' }, { id: 'dima', name: 'Дима' },
    ],
    homeworks: [], deadlines: [],
  }, now)
  assert.deepEqual(day.people.map(p => p.id), ['dima', 'anna', 'vera', 'boris', 'zoya'])
  assert.deepEqual(day.people.map(p => p.todayLessonAt), ['09:00', '12:00', '17:00', undefined, undefined])
  const boris = day.people.find(p => p.id === 'boris')!
  assert.equal(boris.initials, 'БП')
  assert.equal(boris.avatarColor, '#EEE')
  assert.deepEqual({ ...boris.plan, lessonPlan: boris.plan?.lessonPlan.subject },
    { eventId: 'b-near', date: '2026-10-28', startTime: '18:00', title: 'b-near', lessonPlan: 'ближайший' })
  assert.equal(day.people.find(p => p.id === 'anna')!.plan, null) // план есть только у отменённого
  assert.equal(day.nextLessonStart, '12:00') // 09:00 прошёл; 11:00 отменён
  assert.deepEqual(day.lessonDates, ['2026-10-20', '2026-10-26', '2026-10-27', '2026-10-28', '2026-10-30'])
  // на другую дату «следующего урока» нет — часы показывают сегодняшний день
  assert.equal(buildTeacherDay({ calendar: { tasks: [], events: [ev('x', '2026-10-27', '10:00', '11:00')] },
    students: [], homeworks: [], deadlines: [] }, now, '2026-10-27').nextLessonStart, undefined)
}

// ученик: уроки из /api/student/calendar + /api/today/plans без дублей по id; ДЗ сегодня и просроченные; дедлайны;
// слева — его репетиторы (TeacherStudent), с уроком сегодня первыми
{
  const plan = { subject: 'Алгебра', summary: '', reviewSteps: [], activeSteps: [], upcomingSteps: [], generatedAt: '' }
  const day = buildStudentDay({
    calendar: { events: [
      ev('conf', '2026-10-26', '16:00', '17:00', { teacherName: 'Олег Иванов' }),
      ev('booking-1', '2026-10-26', '08:00', '09:00', { teacherName: 'Мария' }),
    ] },
    plans: {
      teachers: [{ id: 'oleg', name: 'Олег Иванов', avatarUrl: null }, { id: 'maria', name: 'Мария', avatarUrl: '/m.png' }, { id: 'ira', name: 'Ира', avatarUrl: null }],
      lessons: [
        { id: 'conf', teacherId: 'oleg', title: 'conf', date: '2026-10-26', startTime: '16:00', endTime: '17:00', lessonPlan: plan },
        { id: 'm-next', teacherId: 'maria', title: 'Чтение', date: '2026-10-29', startTime: '10:00', endTime: '11:00', lessonPlan: null },
        { id: 'past', teacherId: 'ira', title: 'Было', date: '2026-10-25', startTime: '10:00', endTime: '11:00', lessonPlan: plan },
      ],
    },
    homeworks: [
      { id: 'h-today', title: 'Сегодня', dueAt: at(26, 18), status: 'PENDING', href: '/homework/h-today' },
      { id: 'h-sent', title: 'Сдано', dueAt: at(26, 9), status: 'SUBMITTED' },
      { id: 'h-late', title: 'Хвост', dueAt: at(24, 18), status: 'IN_PROGRESS' },
      { id: 'h-late-ok', title: 'Старое', dueAt: at(24, 18), status: 'REVIEWED' },
      { id: 'h-future', title: 'Потом', dueAt: at(29, 18), status: 'PENDING' },
      { id: 'h-nodue', title: 'Без срока', dueAt: null, status: 'PENDING' },
    ],
    deadlines: [
      { folderId: 'f1', folderName: 'Сочинение', deadline: at(26, 10), submitted: false },
      { folderId: 'f2', folderName: 'Проект', deadline: at(26, 20), submitted: true },
    ],
  }, now)
  assert.deepEqual(day.items.map(i => i.id),
    ['dl:f1', 'hw:h-late', 'lesson:booking-1', 'hw:h-sent', 'lesson:conf', 'hw:h-today', 'dl:f2'])
  const byId = Object.fromEntries(day.items.map(i => [i.id, i]))
  assert.equal(byId['hw:h-late'].overdue, true)
  assert.equal(byId['hw:h-late'].start, undefined) // срок был в другой день — время не показываем
  assert.equal(byId['dl:f1'].overdue, true) // 10:00 прошло, не сдано
  assert.equal(byId['dl:f1'].done, false)
  assert.equal(byId['dl:f2'].done, true)
  assert.equal(byId['hw:h-sent'].done, true)
  assert.equal(byId['hw:h-today'].overdue, false)
  assert.equal(byId['hw:h-today'].href, '/homework/h-today')
  assert.equal(byId['lesson:conf'].person, 'Олег Иванов')
  assert.equal(byId['lesson:conf'].personId, 'oleg')
  assert.equal(byId['lesson:conf'].lessonPlan, plan)
  assert.equal(byId['lesson:booking-1'].done, true)
  assert.deepEqual(day.people.map(p => [p.id, p.todayLessonAt]), [['maria', '08:00'], ['oleg', '16:00'], ['ira', undefined]])
  assert.equal(day.people[1].plan?.eventId, 'conf')
  assert.equal(day.people[0].plan, null) // у ближайшего урока Марии плана нет
  assert.equal(day.people[2].plan, null) // план Иры — в прошлом
  assert.equal(day.people[0].avatarUrl, '/m.png')
  assert.equal(day.nextLessonStart, '16:00')
}

// источник не ответил (null) — лента из остальных, флаг частичного сбоя поднят
{
  const raw = { calendar: { events: [ev('l', '2026-10-26', '12:00', '13:00')], tasks: [] }, students: [], homeworks: null, deadlines: [] }
  assert.deepEqual(buildTeacherDay(raw, now).items.map(i => i.id), ['lesson:l'])
  assert.equal(isPartial(raw), true)
  assert.equal(isPartial({ ...raw, homeworks: [] }), false)
}

// ДЗ, которое ещё не отправлено ученику (sendAt в будущем), в ленте не видно
{
  const day = buildStudentDay({ calendar: { events: [] }, plans: null, deadlines: [], homeworks: [
    { id: 'later', title: 'Позже', dueAt: at(26, 18), sendAt: at(26, 12), status: 'PENDING' },
    { id: 'sent', title: 'Уже', dueAt: at(26, 18), sendAt: at(26, 9), status: 'PENDING' },
  ] }, now)
  assert.deepEqual(day.items.map(i => i.id), ['hw:sent'])
}

// урок, начинающийся ровно сейчас (10:30), уже не «следующий»
{
  const day = buildTeacherDay({ calendar: { tasks: [], events: [
    ev('now', '2026-10-26', '10:30', '11:30'), ev('next', '2026-10-26', '14:00', '15:00'),
  ] }, students: [], homeworks: [], deadlines: [] }, now)
  assert.equal(day.nextLessonStart, '14:00')
}

// урок без teacherId сопоставляется по имени, только если имя уникально среди репетиторов ученика
{
  const day = buildStudentDay({ calendar: { events: [ev('b', '2026-10-26', '15:00', '16:00', { teacherName: 'Мария' })] },
    plans: { teachers: [{ id: 'm1', name: 'Мария', avatarUrl: null }, { id: 'm2', name: 'Мария', avatarUrl: null }, { id: 'o', name: 'Олег', avatarUrl: null }], lessons: [] },
    homeworks: [], deadlines: [] }, now)
  assert.deepEqual(day.people.map(p => p.todayLessonAt), [undefined, undefined, undefined])
}

// около полуночи по местному времени: день берётся из местной даты, не из UTC.
// 00:30 в Москве (UTC+3) — ещё вчера по UTC; 23:30 в Нью-Йорке (UTC−4) — уже завтра по UTC.
{
  const tz0 = process.env.TZ
  for (const [tz, h, m] of [['Europe/Moscow', 0, 30], ['America/New_York', 23, 30]] as const) {
    process.env.TZ = tz
    const nowTz = new Date(2026, 9, 26, 12, 0)
    const iso = new Date(2026, 9, 26, h, m).toISOString()
    const teacher = buildTeacherDay({ calendar: { events: [], tasks: [] }, students: [],
      homeworks: [{ id: 'hw', title: 'ДЗ', assignments: [{ id: 'a', status: 'REVIEWED', reviewedAt: iso }] }],
      deadlines: [{ folderId: 'f', folderName: 'Папка', deadline: iso, students: [{ submitted: true }] }] }, nowTz)
    assert.deepEqual(teacher.items.map(i => i.id).sort(), ['dl:f', 'hw:a'], `${tz} ${h}:${m} репетитор`)
    const student = buildStudentDay({ calendar: { events: [] }, plans: null,
      homeworks: [{ id: 'h', title: 'ДЗ', dueAt: iso, status: 'SUBMITTED' }],
      deadlines: [{ folderId: 'f', folderName: 'Папка', deadline: iso, submitted: true }] }, nowTz)
    assert.deepEqual(student.items.map(i => i.id).sort(), ['dl:f', 'hw:h'], `${tz} ${h}:${m} ученик`)
    assert.equal(student.items.find(i => i.id === 'dl:f')!.start, `${String(h).padStart(2, '0')}:${m}`)
  }
  if (tz0 === undefined) delete process.env.TZ
  else process.env.TZ = tz0
}

// чтение: только на сегодня; ученик — сделано, когда страниц за день не меньше цели; репетитор — когда все читающие её выполнили
{
  const cover = { url: null, spineColor: '#7a2e3a' }
  const reading = { role: 'student' as const, streak: { days: 3, readToday: true, idleLeft: 2, week: Array(7).fill(false) }, books: [
    { id: 'k1', title: 'Капитанская дочка', cover, pageCount: 212, lastPage: 47, pagesToday: 12, goal: 10 },
    { id: 'k2', title: 'Алгебра', cover, pageCount: 300, lastPage: 5, pagesToday: 4, goal: 10 },
  ] }
  const raw = { calendar: { events: [] }, plans: null, homeworks: [], deadlines: [], reading }
  const day = buildStudentDay(raw, now)
  const byId = Object.fromEntries(day.items.map(i => [i.id, i]))
  assert.equal(byId['read:k1'].done, true)
  assert.deepEqual(byId['read:k2'].progress, { done: 4, total: 10 })
  assert.equal(byId['read:k2'].href, '/files/books/k2')
  assert.equal(buildStudentDay(raw, now, '2026-10-25').items.length, 0)
  assert.equal(isPartial({ ...raw, reading: null }), true)

  const t = buildTeacherDay({ calendar: { events: [], tasks: [] }, students: [], homeworks: [], deadlines: [], reading: { role: 'teacher', students: [], books: [
    { id: 'k1', title: 'Капитанская дочка', cover, readers: [{ id: 'a', pagesToday: 12, goal: 10 }, { id: 'b', pagesToday: 3, goal: 10 }] },
  ] } }, now)
  assert.deepEqual(t.items[0].progress, { done: 1, total: 2 })
  assert.equal(t.items[0].done, false)
}

console.log('todayModel ok')
