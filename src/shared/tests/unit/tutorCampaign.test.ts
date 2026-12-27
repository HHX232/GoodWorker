/** @jest-environment jsdom */
import { currentCampaign } from '@/shared/lib/activityCampaign'

test('attributes registration to the rendered variant in this tab', () => {
  history.replaceState(null,'','/info-teachers?variant=offer&utm_campaign=123&utm_content=tools_a_45_67')
  document.body.innerHTML = '<span data-tutor-visit="lesson"></span>'
  expect(currentCampaign()).toBe('123|tools_a_45_67|tutor_lesson')
  document.body.innerHTML = ''
  history.replaceState(null,'','/register')
  expect(currentCampaign()).toBe('123|tools_a_45_67|tutor_lesson')
})
