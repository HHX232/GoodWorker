// Client mirrors of GET /api/lecture/[id].

export interface LectureDto {
  id: string
  title: string
  status: 'RECORDING' | 'FINALIZING' | 'READY'
  docJson: unknown
  processedSeq: number
  keepAudio: boolean
  /** Speech language: 'ru' | 'en' | 'auto' (mixed — detected per chunk). */
  language: 'ru' | 'en' | 'auto'
  context: unknown
  recordedMs: number
  chargedCents: number
  costKopecks: number
  fileId: string | null
  location?: { path: string; href: string } | null
  /** Public links (owner only sees these): /lecture/shared/<token>. */
  shareViewToken: string | null
  shareEditToken: string | null
  /** Bumped on every doc save — autosave sends it back as baseVersion. */
  docVersion: number
  createdAt: string
  updatedAt: string
}

export interface ChunkDto {
  seq: number
  startMs: number
  durationMs: number
  text: string
  isFinal: boolean
  hasAudio: boolean
  /** The AI found nothing to note here — not offered to «Законспектировать» again. */
  noContent?: boolean
}

/** Only `billingEnabled` for non-admins — the tariff's internals stay server-side. */
export interface TariffDto {
  billingEnabled: boolean
}

export interface LectureResponse {
  lecture: LectureDto
  chunks: ChunkDto[]
  tariff: TariffDto
  access: boolean
  isAdmin: boolean
  sttConfigured: boolean
}

/** `balance` — the wallet ran out: recording stopped, chunks wait in the phone's queue. */
export type UploadIssue = 'offline' | 'busy' | 'stt' | 'limit' | 'balance' | null
