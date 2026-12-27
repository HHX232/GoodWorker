import { metrikaScript, trackMetrikaPage, YANDEX_METRIKA_ID } from '@/shared/lib/analytics'

const ym = jest.fn()
const browser = window as Window & { ym?: typeof ym }

beforeEach(() => {
  ym.mockClear()
  browser.ym = ym
  localStorage.setItem('gw-analytics-consent', 'yes')
  history.replaceState(null, '', '/?yclid=123')
  const tag = document.createElement('script')
  tag.src = 'https://mc.yandex.ru/metrika/tag.js?id=' + YANDEX_METRIKA_ID
  document.head.appendChild(tag)
  new Function(metrikaScript)()
  tag.remove()
})

test('one initial view, filters, back, no duplicates or fragment views', () => {
  trackMetrikaPage()
  for (const path of ['/teachers', '/teachers?category=chess', '/teachers?category=chess#list', '/teachers']) {
    history.replaceState(null, '', path)
    trackMetrikaPage()
  }
  expect(ym.mock.calls[0]).toEqual([YANDEX_METRIKA_ID, 'init', expect.objectContaining({
    defer: true, clickmap: true, trackLinks: true, webvisor: true
  })])
  const pages = ['/?yclid=123', '/teachers', '/teachers?category=chess', '/teachers'].map(path => location.origin + path)
  expect(ym.mock.calls.slice(1)).toEqual(pages.map((url, i) => [
    YANDEX_METRIKA_ID, 'hit', url, { referer: pages[i - 1] || document.referrer, title: document.title }
  ]))
})

test('no subsequent hits after withdrawal or if blocked', () => {
  history.replaceState(null, '', '/lecture')
  localStorage.setItem('gw-analytics-consent', 'no')
  trackMetrikaPage()
  localStorage.setItem('gw-analytics-consent', 'yes')
  delete browser.ym
  trackMetrikaPage()
  expect(ym).toHaveBeenCalledTimes(2)
})

test.each([
  [true, 'https://metrika.yandex.ru/', '?_ym_debug=1', true],
  [false, 'https://metrika.yandex.ru/', '?_ym_debug=1', false],
  [true, 'https://example.org/', '?_ym_debug=1', false],
  [true, 'https://metrika.yandex.ru/', '', false],
])('tag timing in frame=%s from %s with %s', (frame, referrer, search, delayed) => {
  const events = new EventTarget()
  const win = Object.assign(events, {location: {search}, ym, setTimeout: (fn: () => void) => fn()})
  Object.assign(win, {parent: frame ? {} : win})
  const appendChild = jest.fn()
  const doc = {referrer, readyState: 'loading', scripts: [], head: {appendChild}, createElement: () => ({})}
  new Function('window', 'document', 'ym', metrikaScript)(win, doc, ym)
  expect(appendChild).toHaveBeenCalledTimes(delayed ? 0 : 1)
  events.dispatchEvent(new Event('load'))
  events.dispatchEvent(new Event('load'))
  expect(appendChild).toHaveBeenCalledTimes(1)
})
