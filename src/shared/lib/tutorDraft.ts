export type TutorDraft = {subject: string; duration: number; price: number}

const storageKey = 'gw:tutor-offer'

export function isTutorSubject(subject: unknown): subject is string {
  return typeof subject === 'string' && subject.length <= 120 && /\p{L}/u.test(subject)
}

export function isTutorDraft(value: unknown): value is TutorDraft {
  if (!value || typeof value !== 'object') return false
  const {subject, duration, price} = value as Partial<TutorDraft>
  return isTutorSubject(subject)
    && typeof duration === 'number' && [30, 45, 60, 90, 120, 180].includes(duration)
    && typeof price === 'number' && Number.isInteger(price) && price >= 1 && price <= 9999
}

export function saveTutorDraft(draft: TutorDraft): string | undefined {
  if (!isTutorDraft(draft)) return
  try {
    const createdAt = Date.now()
    sessionStorage.setItem(storageKey, JSON.stringify({createdAt, draft}))
    return createdAt.toString(36)
  } catch {
    return undefined
  }
}

export function takeTutorDraft(params: URLSearchParams): TutorDraft | undefined {
  const marker = params.get('tutorDraft')
  if (params.get('createService') !== '1' || !marker) return
  try {
    const raw = sessionStorage.getItem(storageKey)
    if (!raw) return
    let saved
    try {
      saved = JSON.parse(raw)
    } catch {
      sessionStorage.removeItem(storageKey)
      return
    }
    if (!Number.isSafeInteger(saved?.createdAt)) {
      sessionStorage.removeItem(storageKey)
      return
    }
    if (marker !== saved.createdAt.toString(36)) return
    sessionStorage.removeItem(storageKey)
    const age = Date.now() - saved.createdAt
    if (age >= 0 && age < 30 * 60_000 && isTutorDraft(saved.draft)) return saved.draft
  } catch {
    return undefined
  }
}

// Only an explicit publish action creates this record. Legacy drafts open the editor.
export type TutorOfferDraft = TutorDraft & {title: string; group: boolean; categoryId: string}

export function isTutorCategoryId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 120 && value === value.trim()
}

export function isTutorOfferDraft(value: unknown): value is TutorOfferDraft {
  if (!isTutorDraft(value)) return false
  const {title, group, categoryId} = value as Partial<TutorOfferDraft>
  return typeof title === 'string' && !!title.trim() && title.length <= 120
    && typeof group === 'boolean' && isTutorCategoryId(categoryId)
}

const pendingKey = 'gw:tutor-publish:'

export function saveTutorOffer(draft: TutorOfferDraft): string | undefined {
  if (!isTutorOfferDraft(draft)) return
  try {
    const id = crypto.randomUUID()
    sessionStorage.setItem(pendingKey + id, JSON.stringify({draft, createdAt: Date.now()}))
    return '/teacher-profile?createService=1&publishOffer=' + id
  } catch {
    return undefined
  }
}

export async function publishTutorDraft(draft: TutorOfferDraft, requestId: string, teacherId?: string) {
  if (!teacherId || !isTutorOfferDraft(draft)) throw new Error('Invalid offer')
  const response = await fetch('/api/services', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': requestId,
      'X-Expected-Teacher': teacherId,
    },
    body: JSON.stringify({
      title: draft.title.trim(),
      categoryId: draft.categoryId,
      duration: draft.duration,
      price: draft.price,
      isGroup: draft.group,
      timeFrom: '09:00',
      timeTo: '21:00',
      currency: 'BYN',
    }),
  })
  if (!response.ok) throw new Error('Offer creation failed')
  const {service} = await response.json()
  if (service?.id !== requestId || service.teacherId !== teacherId) {
    throw new Error('Unexpected created service')
  }
  return service
}

// Repeated effects while the same profile is loading share one request.
const publishing = new Map<string, ReturnType<typeof publishTutorDraft>>()

export async function resumeTutorOffer(id: string, teacherId: string) {
  if (!teacherId || !id) return
  const key = pendingKey + id
  const raw = sessionStorage.getItem(key)
  if (!raw) return
  let saved
  try {
    saved = JSON.parse(raw)
  } catch {
    sessionStorage.removeItem(key)
    return
  }
  const age = Date.now() - saved?.createdAt
  if (!Number.isSafeInteger(saved?.createdAt) || age < 0 || age >= 30 * 60_000 || !isTutorOfferDraft(saved.draft)) {
    sessionStorage.removeItem(key)
    return
  }
  if (saved.teacherId && saved.teacherId !== teacherId) return
  if (publishing.has(id)) return publishing.get(id)
  sessionStorage.setItem(key, JSON.stringify({...saved, teacherId}))
  const request = publishTutorDraft(saved.draft, id, teacherId)
  publishing.set(id, request)
  try {
    const service = await request
    sessionStorage.removeItem(key)
    return service
  } finally {
    publishing.delete(id)
  }
}
