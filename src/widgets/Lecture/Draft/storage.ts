import type { JSONContent } from '@tiptap/core'

export interface Draft { title: string; doc: JSONContent; chargedCents?: number }
const prefix = 'gw:lecture-draft:'
const latestKey = 'gw:lecture-draft-latest'
const lifetime = 7 * 86400_000

export function discardDraft(id: string) {
  localStorage.removeItem(prefix + id)
  localStorage.removeItem(prefix + id + ':claim')
  if (localStorage.getItem(latestKey) === id) localStorage.removeItem(latestKey)
}

export function readDraft(id: string): Draft | null {
  const raw = localStorage.getItem(prefix + id)
  if (!raw) return null
  const draft = JSON.parse(raw)
  if (!draft.doc || !(draft.expiresAt > Date.now())) { discardDraft(id); return null }
  return draft
}

export function writeDraft(id: string, draft: Draft) {
  localStorage.setItem(prefix + id, JSON.stringify({...draft, expiresAt: Date.now() + lifetime}))
  localStorage.setItem(latestKey, id)
}

export function latestDraft() {
  const id = localStorage.getItem(latestKey)
  // Remove abandoned drafts on the next visit, including older uploads.
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(prefix) && !key.endsWith(':claim')) readDraft(key.slice(prefix.length))
  }
  return id && readDraft(id) ? id : null
}

export function requestClaim(id: string) { localStorage.setItem(prefix + id + ':claim', '1') }
export function claimRequested(id: string) { return localStorage.getItem(prefix + id + ':claim') === '1' }

export async function importDraft(id:string) {
  const draft = readDraft(id)
  if (!draft) throw Error('Черновик не найден.')
  const res = await fetch('/api/lecture/import', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({id, title:draft.title, doc:draft.doc})})
  if (!res.ok) throw Error('Не удалось сохранить черновик. Попробуйте ещё раз.')
  discardDraft(id)
}
