import bank from './bank.json'
import type {catalog} from './catalog'
import type {Test} from './model'

export function readPreset(meta: (typeof catalog)[number]): Test {
  return {...meta, questions: bank[meta.id as keyof typeof bank]}
}
