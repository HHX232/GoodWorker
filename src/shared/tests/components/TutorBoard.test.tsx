import '@testing-library/jest-dom'
import {act} from 'react'
import {createRoot} from 'react-dom/client'
import {Notes} from '@/_pages/PublickPages/TutorInfo/Lesson/Notes'
import {Demo} from '@/_pages/PublickPages/TutorInfo/Lesson/Demo'

jest.mock('@/shared/lib/today/todayFont', () => ({todayFont: {variable: 'font'}}))
jest.mock('next-intl', () => ({
  useLocale: () => 'ru',
  useTranslations: (namespace: string) => (key: string) =>
    namespace === 'tutorLesson' ? jest.requireActual('../../../../messages/tutorLesson/ru.json')[key] : key
}))
jest.mock('next-auth/react', () => ({useSession: () => ({status: 'unauthenticated'})}))


const container = document.createElement('div')
let root: ReturnType<typeof createRoot>

beforeAll(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true})
})

beforeEach(() => {
  root = createRoot(container)
  act(() => root.render(<Demo notes={<Notes />} />))
})

afterEach(() => act(() => root.unmount()))

function button(name: string) {
  const control = Array.from(container.querySelectorAll('button')).find(
    item => (item.getAttribute('aria-label') ?? item.textContent) === name
  )
  if (!control) throw new Error('Не найдена кнопка «' + name + '»')
  return control
}

function click(name: string) {
  act(() => button(name).click())
}

test('можно выбрать цвет маркера, нарисовать на доске и отменить последний штрих', () => {
  const sheet = container.querySelector<SVGSVGElement>('#board svg[aria-label="Поле для рисования"]')!
  Object.assign(sheet, {
    getBoundingClientRect: () => ({left: 0, top: 0, width: 1000, height: 400}),
    setPointerCapture: jest.fn(),
    hasPointerCapture: () => true
  })
  click('Маркер')
  click('Красный')
  expect(button('Красный')).toHaveAttribute('aria-pressed', 'true')
  expect(button('Отменить')).toBeDisabled()
  for (const type of ['pointerdown', 'pointermove', 'pointerup']) {
    const event = new MouseEvent(type, {bubbles: true, clientX: type === 'pointerdown' ? 10 : 90, clientY: 40})
    act(() => { sheet.dispatchEvent(Object.assign(event, {pointerId: 1, isPrimary: true})) })
  }
  expect(sheet.querySelector('path')?.getAttribute('d')).toMatch(/^M16\.6 62\.0.*L149\.4 62\.0$/)
  expect(button('Отменить')).toBeEnabled()
  click('Отменить')
  expect(sheet.querySelector('path')).toBeNull()
  expect(button('Сбросить рисунок')).toBeDisabled()
})

test('упражнение позволяет исправить ошибку в Past Simple', () => {
  click('go')
  expect(container.textContent).toContain('Попробуйте ещё')
  click('went')
  expect(container.textContent).toContain('Верно')
  expect(container.textContent).toContain('Yesterday I went to school.')
})

test('добавленное занятие сохраняется при возвращении в календарь', () => {
  click('Календарь')
  click('cal_add')
  click('Доска')
  click('Календарь')
  expect(container.textContent).toContain('cal_ev4')
})

test('в конспекте есть формулы производной и график с секущей', () => {
  click('Автоконспект')
  expect(button('Автоконспект')).toHaveAttribute('aria-pressed', 'true')
  const notes = container.querySelector('article')!
  expect(notes.closest('[hidden]')).toBeNull()
  expect(notes.querySelector('h2')).toHaveTextContent('Этот конспект создан автоматически во время урока')
  expect(notes.textContent).toContain('Геометрический смысл производной')
  expect(notes.querySelectorAll('math')).toHaveLength(2)
  expect(notes.querySelector('svg[role="img"]')).toHaveTextContent('x + Δx')
})
