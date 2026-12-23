import {act, type ComponentProps, createElement} from 'react'
import {createRoot} from 'react-dom/client'
import {useSession} from 'next-auth/react'
import {saveTutorDraft, saveTutorOffer, takeTutorDraft} from '@/shared/lib/tutorDraft'
import {TutorAction} from '@/_pages/PublickPages/TutorInfo/TutorAction'

jest.mock('@/shared/lib/today/todayFont', () => ({todayFont: {variable: 'font'}}))
jest.mock('next-auth/react', () => ({useSession: jest.fn()}))

jest.mock('next-intl', () => ({
  useLocale: () => 'ru',
  useTranslations: () => (key: string, values?: {count: number}) =>
    jest.requireActual('../../../../messages/tutorOffer/ru.json')[key].replace('{count, number}', String(values?.count))
}))
jest.mock('@/shared/api', () => ({}))
jest.mock('@tanstack/react-query', () => ({
  useQuery: () => ({data: [{id: 'physics', name: 'Физика', levelNumber: 1, parentId: null}]})
}))

const session = useSession as jest.Mock

beforeAll(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true})
})

const container = document.createElement('div')
let root: ReturnType<typeof createRoot>

beforeEach(() => {
  sessionStorage.clear()
  root = createRoot(container)
})

afterEach(() => {
  jest.restoreAllMocks()
  act(() => root.unmount())
})

function action(intent: 'lesson' | 'offer', draft?: typeof offer, disabled = false) {
  const props: ComponentProps<typeof TutorAction> = {intent, draft, disabled, className: 'cta', children: 'Начать'}
  return createElement(TutorAction, props)
}

test('a guest registers as a teacher and returns directly to the call', () => {
  session.mockReturnValue({status: 'unauthenticated', data: null})
  act(() => root.render(action('lesson')))
  const url = new URL(container.querySelector('a')!.href)
  expect(url.pathname).toBe('/register')
  expect(url.searchParams.get('role')).toBe('teacher')
  expect(url.searchParams.get('callbackUrl')).toBe('/call')
})

test('while session loads and for students there is no protected link', () => {
  session.mockReturnValue({status: 'loading'})
  act(() => root.render(action('offer')))
  expect(container.querySelector('[href]')).toBeNull()
  session.mockReturnValue({status: 'authenticated', data: {user: {role: 'STUDENT'}}})
  act(() => root.render(action('offer')))
  expect(container.querySelector('[href]')).toBeNull()
  expect(container.textContent).toContain('аккаунт репетитора')
})

test.each(['TEACHER', 'ADMIN'])('%s can open the form or call directly', role => {
  session.mockReturnValue({status: 'authenticated', data: {user: {role}}})
  act(() => root.render(action('offer')))
  expect(container.querySelector('a')?.getAttribute('href')).toBe('/teacher-profile?createService=1')
  act(() => root.render(action('lesson')))
  expect(container.querySelector('a')?.getAttribute('href')).toBe('/call')
})

const offer = {categoryId: 'physics', subject: 'Физика', price: 37, duration: 45}

function legacyParams(draft = offer) {
  return new URLSearchParams({createService: '1', tutorDraft: saveTutorDraft(draft)!})
}

test('guest reviews the fields and chooses format before registration', () => {
  session.mockReturnValue({status: 'unauthenticated', data: null})
  HTMLDialogElement.prototype.showModal = jest.fn()
  HTMLDialogElement.prototype.close = jest.fn()
  try {
    act(() => root.render(action('offer', offer)))
    act(() => container.querySelector('a')!.click())
    const form = document.querySelector('dialog form') as HTMLFormElement
    expect(form.querySelector('input[list], datalist, select')).toBeNull()
    const subject = form.querySelector<HTMLButtonElement>('button[aria-expanded]')!
    expect(subject).toHaveTextContent(offer.subject)
    act(() => subject.click())
    const choice = document.querySelector<HTMLButtonElement>('dialog button[aria-pressed=true]')!
    expect(choice).toHaveTextContent(offer.subject)
    act(() => choice.click())
    expect(subject).toHaveAttribute('aria-expanded', 'false')
    expect(form.querySelector('input[name=price]')).toHaveValue(offer.price)
    const duration = form.querySelector<HTMLButtonElement>('[role=combobox]')!
    expect(duration).toHaveTextContent('45 мин')
    act(() => duration.click())
    act(() => form.querySelector<HTMLElement>('[role=option]')!.click())
    expect(duration).toHaveTextContent('30 мин')
    expect(new FormData(form).get('format')).toBe('solo')
    act(() => form.querySelector<HTMLInputElement>('[value=group]')!.click())
    expect(new FormData(form).get('format')).toBe('group')
    expect(sessionStorage.length).toBe(0)
    act(() => form.querySelector<HTMLButtonElement>('[type=button]')!.click())
    expect(document.querySelector('dialog')).toBeNull()
  } finally {
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'close')
  }
})

test('legacy drafts fill the editor once without publishing', () => {
  const params = legacyParams()
  expect(takeTutorDraft(params)).toEqual(offer)
  expect(takeTutorDraft(params)).toBeUndefined()
})

test.each(['Python', 'IELTS', 'Рисование'])('the custom subject %s survives registration', subject => {
  const params = legacyParams({...offer, subject})
  expect(takeTutorDraft(params)?.subject).toBe(subject)
})

test('ordinary creation and a marker alone do not consume the offer', () => {
  const params = legacyParams()
  expect(takeTutorDraft(new URLSearchParams('createService=1'))).toBeUndefined()
  const markerOnly = new URLSearchParams(params)
  markerOnly.delete('createService')
  expect(takeTutorDraft(markerOnly)).toBeUndefined()
  expect(takeTutorDraft(params)).toEqual(offer)
})

test('the draft expires after 30 minutes', () => {
  const params = legacyParams()
  jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 30 * 60_000)
  expect(takeTutorDraft(params)).toBeUndefined()
})

test('corrupted storage is ignored and discarded', () => {
  const params = legacyParams()
  sessionStorage.setItem(sessionStorage.key(0)!, '{')
  expect(takeTutorDraft(params)).toBeUndefined()
  expect(sessionStorage.length).toBe(0)
})

test('if storage is unavailable the guest cannot start automatic publication', () => {
  jest.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
    throw new DOMException('storage is disabled', 'SecurityError')
  })
  expect(saveTutorOffer({...offer, group: false, title: 'Урок'})).toBeUndefined()
  expect(takeTutorDraft(new URLSearchParams('createService=1&tutorDraft=demo'))).toBeUndefined()
})

test.each([
  {price: 0}, {price: 10000}, {price: 5.5}, {duration: 50},
  {subject: ' '}, {subject: '123!!!'}, {subject: 'A'.repeat(121)}
])(
  'invalid conditions %j cannot start the offer handoff', override => {
    session.mockReturnValue({status: 'unauthenticated', data: null})
    act(() => root.render(action('offer', {...offer, ...override})))
    expect(container.querySelector('[href]')).toBeNull()
  }
)

test('clearing the price removes the offer link and clicking the disabled action saves nothing', () => {
  session.mockReturnValue({status: 'unauthenticated', data: null})
  act(() => root.render(action('offer', offer)))
  expect(container.querySelector('[href]')).not.toBeNull()
  act(() => root.render(action('offer', undefined, true)))
  const before = window.location.href
  expect(container.querySelector('[href]')).toBeNull()
  container.querySelector<HTMLElement>('[aria-disabled="true"]')!.click()
  expect(window.location.href).toBe(before)
  expect(sessionStorage.length).toBe(0)
})
