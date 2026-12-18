/* eslint-disable @typescript-eslint/no-explicit-any */
'use client'

import { TestBlock } from '@/entities/store/slices/tasksSlice.slice'
import { StudentAnswer } from '@/features/Tasks/TaskResult/scoreBlock'
import TestService from '@/features/services/TestService.service'
import { useTranslations } from 'next-intl'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  AnswerRecord,
  CallTestStudentView,
  CallTestTeacherView,
  StudentProgress,
  serializeAnswer,
} from './CallTestPanel/CallTestPanel'
import { CallWhiteboard } from './CallWhiteboard/CallWhiteboard'
import { CallChess } from './CallChess/CallChess'
import { acceptChessState, applyChessMove, initialChessState, setChessPosition, type ChessCallState } from './CallChess/chessSync'
import type { BoardMove } from '@/widgets/Chess/Board'
import { ChessKnight } from 'lucide-react'
import { QuickTestBuilder } from './QuickTestBuilder/QuickTestBuilder'
import { CallNotesPanel } from './CallNotesPanel/CallNotesPanel'
import { LessonRuleChart } from './LessonRuleChart'
import styles from './VideoCallPage.module.scss'
import { useCallNotes, type CallNotesStatus } from './hooks/useCallNotes'
import { useTranscription } from './hooks/useTranscription'
import { useVideoRoom } from './hooks/useVideoRoom'
import {
  IconCam, IconCamOff,
  IconCheck,
  IconClipboard,
  IconCopy,
  IconCrown,
  IconKick,
  IconLink,
  IconMicOff, IconMicOn,
  IconPalette,
  IconPhone,
  IconScreenShare, IconScreenShareOff,
  IconStar,
  IconVideo,
  IconVolumeOff, IconVolumeOn,
} from './icons'
import { LAYOUTS, LAYOUT_LABELS, type Layout, type Participant } from './types'

// ── Layout icons (JSX — can't go in .ts) ──────────────────────────────────────
const LAYOUT_ICONS: Record<Layout, React.ReactNode> = {
  pip:   <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="2" y="3" width="20" height="14" rx="2" stroke="currentColor" strokeWidth="1.8"/><rect x="13" y="10" width="8" height="6" rx="1" fill="currentColor" opacity=".5"/></svg>,
  split: <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="2" y="3" width="9" height="18" rx="2" stroke="currentColor" strokeWidth="1.8"/><rect x="13" y="3" width="9" height="18" rx="2" stroke="currentColor" strokeWidth="1.8"/></svg>,
  grid:  <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><rect x="2" y="2" width="9" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.8"/><rect x="13" y="2" width="9" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.8"/><rect x="2" y="13" width="9" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.8"/><rect x="13" y="13" width="9" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.8"/></svg>,
}

// ── Avatar ────────────────────────────────────────────────────────────────────
const COLORS = ['#7c3aed','#db2777','#d97706','#059669','#0284c7','#dc2626','#ea580c','#65a30d']
function nameColor(n: string) {
  let h = 0; for (const c of n) h = (Math.imul(31, h) + c.charCodeAt(0)) | 0
  return COLORS[Math.abs(h) % COLORS.length]
}
function Avatar({ name, url }: { name: string; url?: string }) {
  if (url) return <Image width={100} height={100}  className={styles.avatarImg} src={url} alt={name} />
  return <div className={styles.avatar} style={{ background: nameColor(name) }}>{name[0]?.toUpperCase()}</div>
}

// ── Live caption widget (collapsible) ────────────────────────────────────────
function LiveCaptionWidget({ captionText }: { captionText: string }) {
  const [collapsed, setCollapsed] = useState(false)
  const hasText = captionText.trim().length > 0
  return (
    <div className={`${styles.liveCaption} ${collapsed ? styles.liveCaptionCollapsed : ''}`}>
      <button
        className={styles.liveCaptionHeader}
        onClick={() => setCollapsed(c => !c)}
        aria-label={collapsed ? 'Развернуть субтитры' : 'Свернуть субтитры'}
      >
        <span>Субтитры</span>
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none">
          <path
            d={collapsed ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'}
            stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
          />
        </svg>
      </button>
      {!collapsed && (
        <div className={styles.liveCaptionBody}>
          {hasText
            ? <><span className={styles.liveCaptionDot} /><span>{captionText}</span></>
            : <span className={styles.liveCaptionPlaceholder}>Говорите...</span>
          }
        </div>
      )}
    </div>
  )
}

// ── Draggable PiP tile ────────────────────────────────────────────────────────
// setPointerCapture fires on every pointerdown regardless of whether the user
// actually drags — with no movement threshold, a plain click (e.g. to restore
// a minimized whiteboard) reads as a micro-drag on some devices/browsers and
// the click never lands. Track real movement and fire onClick ourselves when
// there wasn't any, instead of relying on the native click event.
function DraggablePip({ children, index, onClick }: { children: React.ReactNode; index: number; onClick?: () => void }) {
  const [off, setOff] = useState({ x: 0, y: 0 })
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number; moved: boolean } | null>(null)
  return (
    <div
      className={styles.pipTile}
      style={{ '--pip-index': index, transform: `translate(${off.x}px,${off.y}px)` } as React.CSSProperties}
      onPointerDown={(e) => {
        ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        drag.current = { sx: e.clientX, sy: e.clientY, ox: off.x, oy: off.y, moved: false }
      }}
      onPointerMove={(e) => {
        if (!drag.current) return
        const dx = e.clientX - drag.current.sx
        const dy = e.clientY - drag.current.sy
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) drag.current.moved = true
        setOff({ x: drag.current.ox + dx, y: drag.current.oy + dy })
      }}
      onPointerUp={() => {
        const wasClick = !!drag.current && !drag.current.moved
        drag.current = null
        if (wasClick) onClick?.()
      }}
    >
      {children}
    </div>
  )
}

interface AnalyzedError {
  id: string
  description: string | null
  fragment: string | null
  isCorrection: boolean
  outcome?: 'self' | 'progress' | 'unresolved' | 'unknown'
  student: { name: string }
  categories: { category: { translations: { name: string }[] } }[]
}

interface Props {
  userName: string
  autoJoinRoom?: string
  roomId?: string
  ownerIdentity?: string
  localAvatarUrl?: string
  topic?: string
  /** Room subject (category slug); 'chess' shows the chess board button */
  subjectSlug?: string | null
  userRole?: string
  isVip?: boolean
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function VideoCallPage({ userName, autoJoinRoom, roomId, ownerIdentity, localAvatarUrl, topic, subjectSlug, userRole, isVip }: Props) {
  const t = useTranslations('VideoCall')
  const tc = useTranslations('chess.call')
  const router = useRouter()
  const pageRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const page = pageRef.current
    if (!page) return
    const measure = () => page.style.setProperty('--call-top', `${Math.max(0, page.getBoundingClientRect().top + window.scrollY)}px`)
    const header = document.querySelector('header')
    const observer = new ResizeObserver(measure)
    if (header) observer.observe(header)
    measure()
    window.addEventListener('resize', measure)
    return () => { observer.disconnect(); window.removeEventListener('resize', measure) }
  }, [])
  const [roomName] = useState(autoJoinRoom ?? '')
  const [layout, setLayout] = useState<Layout>('pip')
  const [mainSpeaker, setMainSpeaker] = useState<string>(ownerIdentity ?? userName)
  const [copied, setCopied] = useState(false)
  const [showSummary, setShowSummary] = useState(false)
  const [showNotes, setShowNotes] = useState(false)
  const notesBtnRef = useRef<HTMLButtonElement>(null)
  const moreBtnRef = useRef<HTMLButtonElement>(null)
  // Focus goes back to the visible button the panel came from: «Конспект», or «Ещё» on mobile.
  const closeNotes = useCallback(() => {
    setShowNotes(false)
    const btn = notesBtnRef.current?.getClientRects().length ? notesBtnRef.current : moreBtnRef.current
    btn?.focus()
  }, [])
  // Notes status/doc version as broadcast by the owner (participants only; the owner has its own).
  const [remoteNotesStatus, setRemoteNotesStatus] = useState<CallNotesStatus | null>(null)
  const [remoteDocVersion, setRemoteDocVersion] = useState<number | undefined>(undefined)
  const notesStatusRef = useRef<CallNotesStatus | null>(null)
  const [showMore, setShowMore] = useState(false)
  const [barCollapsed, setBarCollapsed] = useState(false)
  const isMobile = typeof navigator !== 'undefined' && /Android|iP(hone|ad|od)/i.test(navigator.userAgent)
  const isDev = process.env.NODE_ENV === 'development'

  const [debugChunks, setDebugChunks] = useState(0)
  const [debugMsgs, setDebugMsgs] = useState<string[]>([])
  const [showLogs, setShowLogs] = useState(false)
const endRoom = useCallback(() => {
  navigator.sendBeacon('/api/call/end', JSON.stringify({ roomName }))
}, [roomName])
useEffect(() => {
  window.addEventListener('beforeunload', endRoom)
  return () => window.removeEventListener('beforeunload', endRoom)
}, [endRoom])
  // Teacher-only: post-call error confirmation
  const [showAnalyzing, setShowAnalyzing] = useState(false)
  const [analyzedErrors, setAnalyzedErrors] = useState<AnalyzedError[]>([])
  const [showErrorConfirm, setShowErrorConfirm] = useState(false)
  const [errorEditMode, setErrorEditMode] = useState(false)
  const [removedErrorIds, setRemovedErrorIds] = useState<Set<string>>(new Set())
  const [expandedErrorId, setExpandedErrorId] = useState<string | null>(null)

  // ── Call test / whiteboard state ───────────────────────────────────────────
  const [callTest, setCallTest] = useState<{ testId: string | null; title: string; blocks: TestBlock[]; mode?: 'test' | 'whiteboard' | 'chess' } | null>(null)
  const callTestRef = useRef(callTest)
  const [callTestProgress, setCallTestProgress] = useState<Record<string, StudentProgress>>({})
  const [localTestSubmitted, setLocalTestSubmitted] = useState(false)
  const [showTestPicker, setShowTestPicker] = useState(false)
  const [testPickerTab, setTestPickerTab] = useState<'list' | 'quick' | 'board'>('list')
  // Whiteboard: remote elements and image files received via data-channel
  const [whiteboardElements, setWhiteboardElements] = useState<any[] | null>(null)
  const [whiteboardFiles, setWhiteboardFiles] = useState<Record<string, any> | null>(null)
  // Chess board (mode 'chess'): the owner's state is the source of truth, see CallChess/chessSync.ts
  const [chessState, setChessState] = useState<ChessCallState | null>(null)
  const chessStateRef = useRef<ChessCallState | null>(null)
  useEffect(() => { chessStateRef.current = chessState }, [chessState])
  const [pickerTests, setPickerTests] = useState<{ id: string; title: string; content: { blocks: TestBlock[] } }[]>([])
  const [pickerLoading, setPickerLoading] = useState(false)

  // Toast state
  const [toast, setToast] = useState<{ message: string; loading: boolean } | null>(null)
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Room limit / invite state
  const [limitBlocked, setLimitBlocked] = useState(false)
  const [showInviteModal, setShowInviteModal] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteStudents, setInviteStudents] = useState<{ id: string; name: string; email: string; avatarUrl?: string | null }[]>([])
  const [inviteSending, setInviteSending] = useState(false)
  const [inviteFeedback, setInviteFeedback] = useState<{ ok: boolean; msg: string } | null>(null)

  // Stable ref for the data-message router — updated on every render so the
  // LiveKit event listener (registered once) always calls the latest handler.
  const dataRouterRef = useRef<((type: string, payload: Record<string, any>, senderIdentity: string) => void) | null>(null)

  // Buffer for reassembling chunked large messages (e.g. whiteboard with images)
  const chunkBufferRef = useRef<Map<string, { parts: string[]; received: number; total: number }>>(new Map())

  // ── Hooks (order matters: room first, then transcription which needs broadcast) ──
  const room = useVideoRoom({
    roomName,
    userName,
    localAvatarUrl,
    // Delegate to the ref so we never need to re-register the LiveKit listener
    onDataMessage: useCallback(
      (type, payload, senderIdentity) => dataRouterRef.current?.(type, payload, senderIdentity),
      [],
    ),
  })

  // Hoist stable values before the data-router useEffect so the Compiler sees them declared first
  const isOwner = !ownerIdentity || ownerIdentity === userName
  const { broadcast, disconnect, joinRoom, mute, muteVideo, kick, toggleLocalAudio, toggleMic, toggleCam, reloadCamera, switchCamera, updateVideoQualities, toggleScreenShare } = room
  const { screenShareEnabled, sharingIdentity } = room

  // Keep refs in sync via effect (React Compiler forbids ref writes during render)
  useEffect(() => { callTestRef.current = callTest }, [callTest])
  const isOwnerRef = useRef(isOwner)
  useEffect(() => { isOwnerRef.current = isOwner }, [isOwner])
  const ownerIdentityRef = useRef(ownerIdentity)
  useEffect(() => { ownerIdentityRef.current = ownerIdentity }, [ownerIdentity])
  // broadcastChunked is declared further below — use a ref so the data-router
  // closure (created before broadcastChunked) always calls the latest version
  const broadcastChunkedRef = useRef<((msg: object) => void) | null>(null)
  const commitChessRef = useRef<((next: ChessCallState) => void) | null>(null)
  const whiteboardElementsRef = useRef<any[] | null>(null)
  useEffect(() => { whiteboardElementsRef.current = whiteboardElements }, [whiteboardElements])
  // Tracks previous testIsMain/layout values so we only reload camera on an
  // actual transition, not on initial mount
  const testWasMainRef = useRef(false)
  const layoutWasRef = useRef<Layout>(layout)
  // Bumped after reloadCamera() settles from a whiteboard/test main-slot transition, forcing
  // useTranscription to build a fresh SpeechRecognition instance (see mediaResetKey doc there).
  const [srResetKey, setSrResetKey] = useState(0)

  // Owner: (re)send whatever occupies the main slot — for late joiners and on request.
  // call_chess_start carries the full state, so receivers reset and take the position atomically.
  const announceMainSlot = useCallback(() => {
    const t = callTestRef.current
    if (!t) return
    if (t.mode === 'whiteboard') {
      broadcast({ type: 'call_whiteboard_start' })
      if (whiteboardElementsRef.current && whiteboardElementsRef.current.length > 0) {
        broadcastChunkedRef.current?.({ type: 'call_whiteboard_update', elements: whiteboardElementsRef.current })
      }
    } else if (t.mode === 'chess') {
      if (chessStateRef.current) broadcast({ type: 'call_chess_start', ...chessStateRef.current })
    } else {
      broadcastChunkedRef.current?.({ type: 'call_test_start', testId: t.testId, title: t.title, blocks: t.blocks })
    }
  }, [broadcast])

  const transcription = useTranscription({
    connected: room.connected,
    micEnabled: room.micEnabled,
    userName,
    broadcast: room.broadcast,
    agentPresent: !!room.agentIdentity,
    mediaResetKey: srResetKey,
  })

  // Wire the data-channel router once (all deps are stable useCallbacks, so this runs once).
  // useEffect — not render — to satisfy React's "no ref writes during render" rule.
  const { handleRemoteMessage } = transcription
  useEffect(() => {
    dataRouterRef.current = (type, payload, senderIdentity) => {
      // Log every incoming data-channel message for the mobile debug panel
      const preview = payload.text ?? payload.transcript ?? payload.layout ?? payload.identity ?? ''
      const entry = `${type}${preview ? ' «' + String(preview).slice(0, 30) + '»' : ''} ← ${senderIdentity.slice(0, 12)}`
      setDebugMsgs(prev => [entry, ...prev].slice(0, 12))
      if (type === 'transcript_chunk') setDebugChunks(c => c + 1)

      // ── Chunk reassembly (for large whiteboard payloads) ──────────────────
      if (type === '_chunk') {
        const { id, i, n, d } = payload
        if (!chunkBufferRef.current.has(id)) {
          chunkBufferRef.current.set(id, { parts: new Array(n).fill(''), received: 0, total: n })
        }
        const buf = chunkBufferRef.current.get(id)!
        buf.parts[i] = d as string
        buf.received++
        if (buf.received === buf.total) {
          chunkBufferRef.current.delete(id)
          try {
            const full = JSON.parse(buf.parts.join(''))
            dataRouterRef.current?.(full.type, full, senderIdentity)
          } catch {}
        }
        return
      }

      if (type === 'layout') { setLayout(payload.layout); return }
      if (type === 'speaker') { setMainSpeaker(payload.identity); return }

      // ── Call test messages ─────────────────────────────────────────────────
      if (type === 'call_test_start') {
        setCallTest({ testId: payload.testId ?? null, title: payload.title, blocks: payload.blocks })
        setCallTestProgress({})
        setLocalTestSubmitted(false)
        return
      }
      if (type === 'call_test_answer') {
        setCallTestProgress(prev => {
          const cur = prev[senderIdentity] ?? { answers: {}, submitted: false }
          return { ...prev, [senderIdentity]: { ...cur, answers: { ...cur.answers, [payload.blockId]: payload.answer } } }
        })
        return
      }
      if (type === 'call_test_submit') {
        setCallTestProgress(prev => {
          const cur = prev[senderIdentity] ?? { answers: {}, submitted: false }
          return { ...prev, [senderIdentity]: { ...cur, answers: payload.answers ?? cur.answers, submitted: true } }
        })
        return
      }
      if (type === 'call_test_stop') {
        setCallTest(null)
        setCallTestProgress({})
        setLocalTestSubmitted(false)
        return
      }
      if (type === 'call_test_request') {
        // Student is requesting test state — re-broadcast if we're the owner and test is active.
        // Use isOwnerRef (not the closed-over isOwner) — the closure is created once and isOwner
        // can change after ownerIdentity resolves asynchronously.
        if (isOwnerRef.current) announceMainSlot()
        return
      }

      // ── Chess board messages (owner = source of truth) ─────────────────────
      // Board state comes only from the room owner — anyone else's start/state/stop is ignored.
      const fromOwner = senderIdentity === ownerIdentityRef.current
      if (type === 'call_chess_start') {
        if (isOwnerRef.current || !fromOwner) return
        setCallTest({ testId: null, title: '', blocks: [], mode: 'chess' })
        setChessState(acceptChessState(null, payload))
        return
      }
      if (type === 'call_chess_state') {
        if (isOwnerRef.current || !fromOwner) return
        setChessState(prev => acceptChessState(prev, payload) ?? prev)
        return
      }
      if (type === 'call_chess_move') {
        const cur = chessStateRef.current
        if (!isOwnerRef.current || !cur || callTestRef.current?.mode !== 'chess') return
        const next = applyChessMove(cur, payload as any, false)
        if (next) commitChessRef.current?.(next) // refused moves are dropped; the mover's preview expires
        return
      }
      if (type === 'call_chess_stop') {
        if (!fromOwner) return
        if (callTestRef.current?.mode === 'chess') setCallTest(null)
        setChessState(null)
        return
      }

      // ── Call notes (the owner's client runs them and tells the room) ───────
      if (type === 'call_notes_status') {
        if (isOwnerRef.current || senderIdentity !== ownerIdentityRef.current || !payload.status) return
        setRemoteNotesStatus(payload.status as CallNotesStatus)
        if (typeof payload.status.docVersion === 'number') setRemoteDocVersion(payload.status.docVersion)
        return
      }
      if (type === 'call_notes_updated') {
        if (!isOwnerRef.current && senderIdentity === ownerIdentityRef.current && typeof payload.docVersion === 'number') setRemoteDocVersion(payload.docVersion)
        return
      }
      if (type === 'call_notes_status_request') {
        if (isOwnerRef.current && notesStatusRef.current) broadcast({ type: 'call_notes_status', status: notesStatusRef.current })
        return
      }

      // ── Whiteboard messages ────────────────────────────────────────────────
      if (type === 'call_whiteboard_start') {
        // Re-announcement for a late joiner: those already on the board keep its elements and images.
        if (callTestRef.current?.mode === 'whiteboard') return
        setCallTest({ testId: null, title: 'Доска', blocks: [], mode: 'whiteboard' })
        setWhiteboardElements(null)
        setWhiteboardFiles(null)
        return
      }
      if (type === 'call_whiteboard_update') {
        if (payload.elements) setWhiteboardElements(payload.elements)
        if (payload.files && Object.keys(payload.files).length > 0) {
          setWhiteboardFiles(prev => ({ ...prev, ...payload.files }))
        }
        return
      }

      // Chrome SR messages — senderIdentity IS the speaker
      if (type === 'sr_live' || type === 'sr_final') {
        handleRemoteMessage(type, senderIdentity, payload.text ?? '')
        return
      }

      // Agent messages — senderIdentity is the agent bot, payload.participant is the speaker
      if (type === 'transcript_chunk') {
        handleRemoteMessage(type, payload.participant ?? senderIdentity, payload.text ?? '')
        return
      }
      if (type === 'session_transcript') {
        handleRemoteMessage(type, '', payload.transcript ?? '')
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleRemoteMessage])

  const isMainSpeaker = mainSpeaker === userName
  const canModerate = isOwner

  // ── Chunked broadcast (splits messages >55 KB to stay under LiveKit's 65535-byte limit) ──
  const CHUNK_SIZE = 50_000
  const broadcastChunked = useCallback((msg: object) => {
    const str = JSON.stringify(msg)
    if (str.length <= CHUNK_SIZE) { broadcast(msg); return }
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
    const total = Math.ceil(str.length / CHUNK_SIZE)
    for (let idx = 0; idx < total; idx++) {
      broadcast({ type: '_chunk', id, i: idx, n: total, d: str.slice(idx * CHUNK_SIZE, (idx + 1) * CHUNK_SIZE) })
    }
  }, [broadcast])
  // Wire ref so data-router closure (created before broadcastChunked) always calls the latest version
  useEffect(() => { broadcastChunkedRef.current = broadcastChunked }, [broadcastChunked])

  // ── Room-level broadcast actions ──────────────────────────────────────────
  const changeLayout = useCallback((l: Layout) => {
    setLayout(l)
    broadcast({ type: 'layout', layout: l })
  }, [broadcast])

  const transferSpeaker = useCallback((identity: string) => {
    setMainSpeaker(identity)
    broadcast({ type: 'speaker', identity })
    updateVideoQualities(identity, room.activeSpeakers)
  }, [broadcast, updateVideoQualities, room.activeSpeakers])

  const shareLink = useCallback(() => {
    const url = roomId ? `${window.location.origin}/call/${roomId}` : window.location.href
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }, [roomId])

  // ── Toast helpers ──────────────────────────────────────────────────────────
  const showToast = useCallback((message: string, loading = true) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    setToast({ message, loading })
    if (!loading) {
      toastTimerRef.current = setTimeout(() => setToast(null), 2200)
    }
  }, [])

  // ── Camera actions with toast ──────────────────────────────────────────────
  const handleReloadCamera = useCallback(async () => {
    showToast('Перезапуск камеры...')
    await reloadCamera()
    showToast('Камера перезапущена', false)
  }, [reloadCamera, showToast])

  const handleSwitchCamera = useCallback(async () => {
    showToast('Смена камеры...')
    await switchCamera()
    showToast('Камера изменена', false)
  }, [switchCamera, showToast])

  const handleToggleScreenShare = useCallback(async () => {
    showToast(screenShareEnabled ? 'Остановка демонстрации...' : 'Запуск демонстрации...')
    await toggleScreenShare()
    setToast(null)
  }, [screenShareEnabled, toggleScreenShare, showToast])

  // ── Leave ──────────────────────────────────────────────────────────────────
  const { callNotes } = transcription

  // Auto-notes: the owner's client ticks every 60 s; its status goes to everyone's notes panel.
  // The snapshot reads the owner's live board through CallWhiteboard's onSceneApi.
  const boardSceneRef = useRef<(() => { elements: readonly any[]; files: Record<string, any> }) | null>(null)
  const onBoardSceneApi = useCallback((read: () => { elements: readonly any[]; files: Record<string, any> }) => { boardSceneRef.current = read }, [])
  const readBoardScene = useCallback(() => boardSceneRef.current?.() ?? null, [])
  // Board unmounted (owner looks at another tile) → drop the frozen api, snapshot falls back to page state.
  const boardHostRef = useCallback((el: HTMLDivElement | null) => { if (!el) boardSceneRef.current = null }, [])
  const callNotesOn = isOwner && room.connected
  const { flush: flushCallNotes, status: notesStatus } = useCallNotes({
    enabled: callNotesOn,
    roomName,
    callNotes,
    board: { active: callTest?.mode === 'whiteboard', elements: whiteboardElements, files: whiteboardFiles, read: readBoardScene },
  })
  // Owner → room: every status change, and "the doc changed" after each successful tick.
  useEffect(() => {
    if (!isOwner) return
    notesStatusRef.current = notesStatus
    broadcast({ type: 'call_notes_status', status: notesStatus })
  }, [isOwner, notesStatus, broadcast])
  useEffect(() => {
    if (isOwner && notesStatus.docVersion !== undefined) broadcast({ type: 'call_notes_updated', docVersion: notesStatus.docVersion })
  }, [isOwner, notesStatus.docVersion, broadcast])

  // Owner exit: last tick (≤ 5 s) first, finish last — after the error review, so the
  // finale puts the confirmed errors into the notes. finish answers 202 and works on its own.
  const flushCallNotesSoon = useCallback(async () => {
    if (callNotesOn) await Promise.race([flushCallNotes(), new Promise(res => setTimeout(res, 5000))])
  }, [callNotesOn, flushCallNotes])
  // finish goes exactly once per exit path (double click in confirmErrors, a tab closed mid-way).
  const notesFinishSent = useRef(false)
  // Set once the owner's exit has started — before that a reload/closed tab must not finalize.
  const ownerLeaving = useRef(false)
  const sendCallNotesFinish = useCallback(() => {
    if (!isOwner || notesFinishSent.current) return
    notesFinishSent.current = true
    fetch('/api/call/notes/finish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomName }),
      keepalive: true,
    }).catch(e => console.warn('[callNotes] finish failed', e))
  }, [isOwner, roomName])
  // Tab closed anywhere on the way out (during «Анализирую…», in the errors window) — a beacon instead.
  useEffect(() => {
    if (!isOwner) return
    const onLeave = () => {
      if (!ownerLeaving.current || notesFinishSent.current) return
      notesFinishSent.current = true
      navigator.sendBeacon('/api/call/notes/finish', new Blob([JSON.stringify({ roomName })], { type: 'application/json' }))
    }
    window.addEventListener('pagehide', onLeave)
    window.addEventListener('beforeunload', onLeave)
    return () => {
      window.removeEventListener('pagehide', onLeave)
      window.removeEventListener('beforeunload', onLeave)
    }
  }, [isOwner, roomName])

  const leaveRoom = useCallback(() => {
    // Ask the agent for its accumulated transcript before showing summary
    broadcast({ type: 'transcript_request' })
    if (callNotes.length > 0 || transcription.finalTranscript) {
      setShowSummary(true)
    } else {
      ownerLeaving.current = true
      flushCallNotesSoon().then(sendCallNotesFinish).then(() => disconnect()).then(() => router.push('/profile'))
    }
  }, [callNotes, disconnect, router, broadcast, transcription.finalTranscript, flushCallNotesSoon, sendCallNotesFinish])

  const confirmLeave = useCallback(async () => {
    setShowSummary(false)
    ownerLeaving.current = true
    await flushCallNotesSoon()

    const transcriptRaw = transcription.finalTranscript
      ?? transcription.callNotes.map(n => `${n.identity}: ${n.text}`).join('\n')

    // Save transcript
    if (transcriptRaw) {
      try {
        await fetch('/api/call/transcript', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            roomName,
            transcriptRaw,
            transcriptJson: transcription.finalTranscript ? null : transcription.callNotes,
            participants: room.participants.map(p => ({ identity: p.identity })),
          }),
        })
      } catch {}
    }

    // Teacher-only: analyze errors before disconnecting
    if (isOwner) {
      setShowAnalyzing(true)
      try {
        const res = await fetch('/api/call/analyze-errors', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomName }),
        })
        const data = await res.json()
        if (Array.isArray(data.errors) && data.errors.length > 0) {
          setAnalyzedErrors(data.errors)
          setRemovedErrorIds(new Set())
          setErrorEditMode(false)
          setExpandedErrorId(null)
          setShowAnalyzing(false)
          setShowErrorConfirm(true)
          return // finish goes after confirmErrors
        }
      } catch {}
      setShowAnalyzing(false)
      sendCallNotesFinish()
    }

    await disconnect()
    endRoom()  
    router.push('/profile')
  }, [isOwner, disconnect, router, roomName, transcription, room.participants,
      setShowAnalyzing, setAnalyzedErrors, setRemovedErrorIds, setErrorEditMode,
      setExpandedErrorId, setShowErrorConfirm,endRoom, flushCallNotesSoon, sendCallNotesFinish])

  const confirmErrors = useCallback(async () => {
    if (removedErrorIds.size > 0) {
      await Promise.all(
        Array.from(removedErrorIds).map(id =>
          fetch(`/api/call/analyze-errors/${id}`, { method: 'DELETE' }).catch(() => {})
        )
      )
    }
    setShowErrorConfirm(false)
    sendCallNotesFinish()
    await disconnect()
    endRoom()
    router.push('/profile')
  }, [removedErrorIds, disconnect, router,endRoom, sendCallNotesFinish])

  // ── Sync video quality when main speaker or active speakers change ──────────
  useEffect(() => {
    if (room.connected) updateVideoQualities(mainSpeaker, room.activeSpeakers)
  }, [mainSpeaker, room.connected, room.activeSpeakers, updateVideoQualities])

  // ── Test sync: teacher re-broadcasts when someone joins; student requests ──
  const participantCount = room.participants.length
  useEffect(() => {
    if (!room.connected || participantCount === 0) return
    if (isOwnerRef.current) {
      // Re-announce test / whiteboard / chess board to newly joined participants
      announceMainSlot()
    } else {
      // Ask teacher to send current test state and the notes status
      broadcast({ type: 'call_test_request' })
      broadcast({ type: 'call_notes_status_request' })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [participantCount])

  // ── Reload camera whenever the test/whiteboard tile enters/leaves the main slot, OR the layout mode changes ──
  // Fires after React paints new DOM. The local <video> element is looked up by id
  // (see attachVideoWithRetry) and gets recreated in a differently-sized container
  // on ANY of these transitions — a whiteboard/test main-slot change, or switching
  // between pip/split/grid (renderVideo renders a structurally different tree per
  // layout, so React remounts the tile instead of just resizing it) — which detaches
  // the live track. Both testIsMain directions and every layout change need a
  // reload (the *WasRef guards only skip the initial mount, where nothing actually
  // transitioned yet).
  // On some webcam/mic combo devices, stopping+restarting the camera track here also
  // hiccups the OS audio-capture device the browser's SpeechRecognition (subtitles/
  // конспект) is reading from — and once that happens, restarting the SAME SR instance
  // never recovers, so bump srResetKey once the reload settles to force a fresh one.
  const testIsMainForEffect = callTest !== null && mainSpeaker === '__test__'
  useEffect(() => {
    const wasMain = testWasMainRef.current
    const wasLayout = layoutWasRef.current
    testWasMainRef.current = testIsMainForEffect
    layoutWasRef.current = layout
    if (wasMain !== testIsMainForEffect || wasLayout !== layout) {
      // Slight delay so React finishes mounting video elements before reload
      const t = setTimeout(async () => {
        await reloadCamera()
        setSrResetKey(k => k + 1)
      }, 800)
      return () => clearTimeout(t)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testIsMainForEffect, layout])

  // ── Auto-join (with room limit check) ─────────────────────────────────────
  useEffect(() => {
    if (autoJoinRoom) {
      if (roomId) {
        fetch(`/api/call/rooms/limit?roomId=${roomId}`)
          .then(r => r.json())
          .then(data => { if (!data.allowed) setLimitBlocked(true); else joinRoom() })
          .catch(() => joinRoom())
      } else {
        joinRoom()
      }
    }
    return () => { disconnect() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── Fetch students when invite modal opens (teacher only) ──────────────────
  useEffect(() => {
    if (!showInviteModal || userRole !== 'TEACHER') return
    fetch('/api/call/my-students')
      .then(r => r.json())
      .then(data => setInviteStudents(data.students ?? []))
      .catch(() => {})
  }, [showInviteModal, userRole])

  // ── Invite send handler ────────────────────────────────────────────────────
  const handleSendInvite = async () => {
    if (!inviteEmail.trim() || !roomId) return
    setInviteSending(true)
    setInviteFeedback(null)
    try {
      const res = await fetch('/api/call/rooms/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId, targetEmail: inviteEmail.trim() }),
      })
      if (res.ok) {
        setInviteFeedback({ ok: true, msg: 'Приглашение отправлено' })
        setInviteEmail('')
      } else {
        const data = await res.json()
        const msg = data.error === 'USER_NOT_FOUND' ? 'Пользователь не найден' : 'Ошибка отправки'
        setInviteFeedback({ ok: false, msg })
      }
    } catch {
      setInviteFeedback({ ok: false, msg: 'Ошибка соединения' })
    } finally {
      setInviteSending(false)
    }
  }

  // ── Tile renderer ──────────────────────────────────────────────────────────
  const renderTile = (p: Participant, large = false, isPip = false) => {
    const noVid = p.videoMuted || (p.isLocal && !room.camEnabled)
    const audioMuted = p.audioMuted || (p.isLocal && !room.micEnabled)
    const captionText = p.isLocal
      ? transcription.liveText
      : (transcription.remoteLiveTexts[p.identity] || '')
    const showCaption = large || (p.identity === mainSpeaker && layout !== 'pip')

    return (
      <div key={p.identity} className={`${styles.tile} ${p.isLocal ? styles.tileLocal : ''} ${large ? styles.tileLarge : ''} ${isPip ? styles.tilePip : ''}`}>
        <video id={`v-${p.identity}`} className={styles.video} autoPlay playsInline muted={p.isLocal} disablePictureInPicture />
        {noVid && <div className={styles.noVideo}><Avatar name={p.identity} url={p.avatarUrl} /></div>}
        <div className={styles.tileMeta}>
          <span className={styles.tileName}>{p.identity}</span>
          <div className={styles.tileBadges}>
            {p.isLocal && <span className={styles.badgeYou}>ВЫ</span>}
            {p.identity === mainSpeaker && <span className={styles.badgeOwner}><IconCrown /></span>}
          </div>
        </div>
        {audioMuted && <span className={styles.mutedIcon}><IconMicOff /></span>}
        {p.localAudioMuted && <span className={styles.localMutedIcon}><IconVolumeOff /></span>}

        {showCaption && <LiveCaptionWidget captionText={captionText} />}

        {!p.isLocal && (
          <div className={styles.tileActions}>
            <button className={styles.actionBtn} onClick={() => toggleLocalAudio(p.identity)}>
              {p.localAudioMuted ? <IconVolumeOn /> : <IconVolumeOff />}
              {p.localAudioMuted ? 'Снять заглушение' : 'Заглушить у себя'}
            </button>
            {canModerate && (<>
              {p.identity !== mainSpeaker && (
                <button className={styles.actionBtn} onClick={() => transferSpeaker(p.identity)}>
                  <IconStar /> Главный
                </button>
              )}
              {!audioMuted && (
                <button className={styles.actionBtn} onClick={() => mute(p.identity)}>
                  <IconMicOff /> Запретить аудио
                </button>
              )}
              {!p.videoMuted && (
                <button className={styles.actionBtn} onClick={() => muteVideo(p.identity)}>
                  <IconCamOff /> Запретить видео
                </button>
              )}
              <button className={`${styles.actionBtn} ${styles.actionBtnDanger}`} onClick={() => kick(p.identity)}>
                <IconKick /> Исключить
              </button>
            </>)}
          </div>
        )}
      </div>
    )
  }

  // ── Video layout ──────────────────────────────────────────────────────────
  const testIsMain = callTest !== null && mainSpeaker === '__test__'
  const mainPart = (() => {
    if (testIsMain) return null
    if (layout === 'pip' && room.participants.length === 2) {
      return room.participants.find(p => !p.isLocal) ?? room.participants[0]
    }
    return room.participants.find(p => p.identity === mainSpeaker) ?? room.participants[0]
  })()
  const sideParts = room.participants.filter(p => p !== mainPart)

  // Dev-only stub participant to preview the multi-person layout without a 2nd real client
  const fakeParticipant: Participant = {
    identity: 'Гость (демо)',
    isLocal: false,
    audioMuted: true,
    videoMuted: true,
    localAudioMuted: false,
  }
  const showFake = isDev

  const renderVideo = () => {
    if (room.participants.length === 0) return (
      <div className={styles.waiting}><div className={styles.waitingPulse} /><p>Ожидаем участников...</p></div>
    )
    // split/grid never had a rendering path for a focused main tile — only
    // pip's branch below actually calls renderTestTile(true). So opening the
    // whiteboard while in split/grid ("PiP нестандартный", i.e. not pip)
    // silently showed nothing but the camera tiles, since testIsMain was
    // true but nothing in the split/grid JSX below ever checked it. Whenever
    // something is focused as main, always use the pip-style "big focus +
    // floating thumbnails" treatment regardless of the chosen layout — the
    // layout choice only matters when nothing is focused.
    if (layout === 'pip' || testIsMain) {
      return (
        <div className={styles.pipArea}>
          {testIsMain
            ? renderTestTile(true)
            : mainPart && renderTile(mainPart, true)
          }
          {/* side pips: real participants (+ dev stub) */}
          {(testIsMain ? room.participants : [...sideParts, ...(showFake ? [fakeParticipant] : [])]).map((p, i) => (
            <DraggablePip key={p.identity} index={i}>{renderTile(p, false, true)}</DraggablePip>
          ))}
          {/* test as small pip when not main */}
          {!testIsMain && callTest && (
            <DraggablePip key="__test__" index={sideParts.length} onClick={restoreTest}>
              {renderTestTile(false)}
            </DraggablePip>
          )}
        </div>
      )
    }
    // In split/grid: whiteboard that's been hidden shows as a floating PiP;
    // regular test tiles stay in the grid so progress counters remain visible.
    const boardMode = callTest?.mode === 'whiteboard' || callTest?.mode === 'chess'
    const whiteboardPip = !testIsMain && boardMode && (
      <DraggablePip key="__test__" index={sideParts.length} onClick={restoreTest}>
        {renderTestTile(false)}
      </DraggablePip>
    )
    if (layout === 'split') return (
      <div className={styles.splitArea}>
        {room.participants.map(p => renderTile(p))}
        {showFake && renderTile(fakeParticipant)}
        {callTest && !boardMode && renderTestTile(false)}
        {whiteboardPip}
      </div>
    )
    const totalCount = room.participants.length + (showFake ? 1 : 0) + (callTest && !boardMode ? 1 : 0)
    return (
      <div className={styles.gridArea} data-count={totalCount}>
        {room.participants.map(p => renderTile(p))}
        {showFake && renderTile(fakeParticipant)}
        {callTest && !boardMode && renderTestTile(false)}
        {whiteboardPip}
      </div>
    )
  }

  // ── Notes panel: transcript tab (the panel itself is CallNotesPanel) ──────
  const renderTranscript = () => {
    const locallyMuted = new Set(room.participants.filter(p => p.localAudioMuted).map(p => p.identity))
    const visibleNotes = callNotes.filter(n => !locallyMuted.has(n.identity))
    return (
      <div className={styles.notesList}>
        {!transcription.browserHasSpeech && callNotes.length === 0 && (
          <span className={styles.notesSrWarning}>Нужен агент или Chrome</span>
        )}
        {transcription.srError && (
          <p className={styles.notesSrError}>{transcription.srError}</p>
        )}
        {visibleNotes.length === 0 ? (
          <p className={styles.notesEmpty}>
            {!transcription.browserHasSpeech
              ? 'Браузер не поддерживает Speech Recognition. Используйте Chrome.'
              : transcription.srError
              ? 'Транскрипция недоступна — текст появится если подключён агент.'
              : 'Говорите — текст появится здесь...'}
          </p>
        ) : (
          visibleNotes.map((n, i) => {
            const mine = n.identity === userName
            return (
              <div key={i} className={`${styles.noteMsg} ${mine ? styles.noteMsgMine : styles.noteMsgOther}`}>
                {!mine && <span className={styles.noteMsgAuthor}>{n.identity}</span>}
                <span className={styles.noteMsgBubble}>{n.text}</span>
              </div>
            )
          })
        )}
      </div>
    )
  }

  // ── Summary modal ──────────────────────────────────────────────────────────
  const renderSummaryModal = () => {
    // Prefer the agent's formatted transcript (higher quality); fall back to callNotes
    const text = transcription.finalTranscript
      ?? callNotes.map(n => `${n.identity} — ${n.text}`).join('\n')
    return (
      <div className={styles.summaryOverlay}>
        <div className={styles.summaryModal}>
          <div className={styles.summaryHeader}>
            <h2 className={styles.summaryTitle}>Конспект звонка</h2>
            <button className={styles.closeBtn} onClick={() => setShowSummary(false)} aria-label="Закрыть">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
          <pre className={styles.summaryBody}>{text || 'Нет записей'}</pre>
          <div className={styles.summaryActions}>
            {text && (
              <button className={styles.pill} onClick={() => navigator.clipboard.writeText(text)}>
                <IconCopy /> Копировать
              </button>
            )}
            <button className={styles.summaryLeaveBtn} onClick={confirmLeave}>
              Выйти из звонка
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ── Error confirmation modal (teacher only) ───────────────────────────────
  const renderErrorConfirmModal = () => {
    const visible = analyzedErrors.filter(e => !removedErrorIds.has(e.id))
    const errors = visible.filter(e => !e.isCorrection)
    const corrections = visible.filter(e => e.isCorrection)

    return (
      <div className={styles.summaryOverlay}>
        <div className={styles.errorConfirmModal} role="dialog" aria-modal="true" aria-label="Итоги занятия">
          <h2 className={styles.summaryTitle}>Итоги занятия</h2>
          <p className={styles.errorConfirmDesc}>Система обнаружила на этом занятии:</p>

          <div className={styles.errorConfirmCounts}>
            <div className={styles.errorConfirmCount}>
              <span className={styles.errorConfirmCountNum} style={{ color: '#DC2626' }}>{errors.length}</span>
              <span className={styles.errorConfirmCountLabel}>ошибок</span>
            </div>
            <div className={styles.errorConfirmCount}>
              <span className={styles.errorConfirmCountNum} style={{ color: '#22c55e' }}>{corrections.length}</span>
              <span className={styles.errorConfirmCountLabel}>исправлений</span>
            </div>
          </div>

          <LessonRuleChart entries={visible} />

          {!errorEditMode ? (
            <>
              <div className={styles.errorPreviewList}>
                {visible.slice(0, 5).map(e => (
                  <div key={e.id} className={`${styles.errorPreviewItem} ${e.isCorrection ? styles.errorPreviewCorrection : styles.errorPreviewError}`}>
                    <span className={styles.errorPreviewBadge}>{e.isCorrection ? '✓' : '!'}</span>
                    <span className={styles.errorPreviewText}>{e.description}</span>
                  </div>
                ))}
                {visible.length > 5 && (
                  <p className={styles.errorPreviewMore}>+ ещё {visible.length - 5}</p>
                )}
              </div>
              <div className={styles.summaryActions}>
                <button className={styles.pill} onClick={() => setErrorEditMode(true)}>
                  Редактировать
                </button>
                <button className={styles.summaryLeaveBtn} onClick={confirmErrors}>
                  Согласен — завершить
                </button>
              </div>
            </>
          ) : (
            <>
              <div className={styles.errorEditList}>
                {visible.length === 0 && (
                  <p className={styles.notesEmpty}>Все записи удалены</p>
                )}
                {visible.map(e => (
                  <div key={e.id} className={`${styles.errorEditItem} ${e.isCorrection ? styles.errorEditCorrection : styles.errorEditError}`}>
                    <div className={styles.errorEditTop}>
                      <span className={`${styles.errorTypeBadge} ${e.isCorrection ? styles.errorTypeBadgeOk : styles.errorTypeBadgeBad}`}>
                        {e.isCorrection ? 'Исправлено' : 'Ошибка'}
                      </span>
                      <span className={styles.errorWho}>{e.student.name}</span>
                      <div style={{ flex: 1 }} />
                      {e.fragment && (
                        <button
                          className={styles.errorExpandBtn}
                          onClick={() => setExpandedErrorId(prev => prev === e.id ? null : e.id)}
                          title="Показать фрагмент конспекта"
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                            <polyline points={expandedErrorId === e.id ? '18 15 12 9 6 15' : '6 9 12 15 18 9'} />
                          </svg>
                        </button>
                      )}
                      <button
                        className={styles.errorRemoveBtn}
                        onClick={() => setRemovedErrorIds(prev => { const s = new Set(prev); s.add(e.id); return s })}
                        title="Убрать"
                      >×</button>
                    </div>
                    <p className={styles.errorEditDesc}>{e.description}</p>
                    {expandedErrorId === e.id && e.fragment && (
                      <div className={styles.errorFragment}>
                        <span className={styles.errorFragmentLabel}>Фрагмент конспекта:</span>
                        <p className={styles.errorFragmentText}>«{e.fragment}»</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className={styles.summaryActions}>
                <button className={styles.pill} onClick={() => setErrorEditMode(false)}>← Назад</button>
                <button className={styles.summaryLeaveBtn} onClick={confirmErrors}>
                  Подтвердить и завершить
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    )
  }

  // ── Call test helpers ─────────────────────────────────────────────────────
  const launchTest = useCallback((testId: string | null, title: string, blocks: TestBlock[]) => {
    const payload = { type: 'call_test_start', testId, title, blocks }
    setCallTest({ testId, title, blocks })
    setCallTestProgress({})
    setLocalTestSubmitted(false)
    broadcastChunked(payload)   // blocks can exceed 50KB → must chunk
    setShowTestPicker(false)
    setMainSpeaker('__test__')
    broadcast({ type: 'speaker', identity: '__test__' })
  }, [broadcast, broadcastChunked])

  const stopTest = useCallback(() => {
    setCallTest(null)
    setCallTestProgress({})
    setWhiteboardElements(null)
    broadcast({ type: 'call_test_stop' })
    setMainSpeaker(ownerIdentity ?? userName)
    broadcast({ type: 'speaker', identity: ownerIdentity ?? userName })
  }, [broadcast, ownerIdentity, userName])

  const launchWhiteboard = useCallback(() => {
    setCallTest({ testId: null, title: 'Доска', blocks: [], mode: 'whiteboard' })
    setWhiteboardElements(null)
    setWhiteboardFiles(null)
    broadcast({ type: 'call_whiteboard_start' })
    setShowTestPicker(false)
    setMainSpeaker('__test__')
    broadcast({ type: 'speaker', identity: '__test__' })
  }, [broadcast])

  const broadcastWhiteboard = useCallback((elements: readonly any[], files: Record<string, any>) => {
    setWhiteboardElements(elements as any[])
    broadcastChunked({ type: 'call_whiteboard_update', elements, files })
  }, [broadcastChunked])

  // ── Chess board ───────────────────────────────────────────────────────────
  const commitChess = useCallback((next: ChessCallState) => {
    chessStateRef.current = next // sync now: two moves can arrive before the next render
    setChessState(next)
    broadcast({ type: 'call_chess_state', ...next })
  }, [broadcast])
  useEffect(() => { commitChessRef.current = commitChess }, [commitChess])

  const launchChess = useCallback(() => {
    const next = initialChessState() // receivers reset on call_chess_start, so seq may restart
    chessStateRef.current = next
    setChessState(next)
    setCallTest({ testId: null, title: '', blocks: [], mode: 'chess' })
    broadcast({ type: 'call_chess_start', ...next })
    setMainSpeaker('__test__')
    broadcast({ type: 'speaker', identity: '__test__' })
  }, [broadcast])

  const stopChess = useCallback(() => {
    setCallTest(null)
    broadcast({ type: 'call_chess_stop' })
    setMainSpeaker(ownerIdentity ?? userName)
    broadcast({ type: 'speaker', identity: ownerIdentity ?? userName })
  }, [broadcast, ownerIdentity, userName])

  const moveChess = useCallback((m: BoardMove) => {
    const cur = chessStateRef.current
    if (!cur) return
    if (!isOwner) { broadcast({ type: 'call_chess_move', ...m, seq: cur.seq }); return }
    const next = applyChessMove(cur, { ...m, seq: cur.seq }, true)
    if (next) commitChess(next)
  }, [broadcast, commitChess, isOwner])

  const setChessFen = useCallback((fen: string) => {
    const cur = chessStateRef.current
    const next = cur && setChessPosition(cur, fen)
    if (next) commitChess(next)
    return !!next
  }, [commitChess])

  const setChessMoveAllowed = useCallback((moveAllowed: ChessCallState['moveAllowed']) => {
    const cur = chessStateRef.current
    if (cur) commitChess({ ...cur, moveAllowed, seq: cur.seq + 1 })
  }, [commitChess])

  // Students minimize the whiteboard locally (don't broadcast speaker change)
  const localHideWhiteboard = useCallback(() => {
    setMainSpeaker(ownerIdentity ?? userName)
  }, [ownerIdentity, userName])

  const hideTest = useCallback(() => {
    const fallback = ownerIdentity ?? userName
    setMainSpeaker(fallback)
    broadcast({ type: 'speaker', identity: fallback })
  }, [broadcast, ownerIdentity, userName])

  // Clicking the minimized whiteboard/test pip brings it back to the main slot.
  const restoreTest = useCallback(() => {
    setMainSpeaker('__test__')
    broadcast({ type: 'speaker', identity: '__test__' })
  }, [broadcast])

  const openTestPicker = useCallback(async () => {
    setShowTestPicker(true)
    setTestPickerTab('list')
    setPickerLoading(true)
    try {
      const data = await TestService.getMyTests()
      setPickerTests(data as Parameters<typeof setPickerTests>[0])
    } catch {}
    setPickerLoading(false)
  }, [])

  // ── Virtual test tile ─────────────────────────────────────────────────────
  const renderTestTile = (large: boolean) => {
    if (!callTest) return null
    const isBoardMode = callTest.mode === 'whiteboard' || callTest.mode === 'chess'
    const students = room.participants.filter(p => !p.isLocal)
    const isOneOnOne = students.length === 1
    const submitted = Object.values(callTestProgress).filter(p => p.submitted).length
    const total = students.length

    if (large) {
      // ── Whiteboard mode ──────────────────────────────────────────────────
      if (callTest.mode === 'whiteboard') {
        return (
          <div key="__test__" className={`${styles.tile} ${styles.tileLarge} ${styles.testTileLarge}`}>
            <div className={styles.testTileContent} ref={boardHostRef}>
              <CallWhiteboard
                remoteElements={whiteboardElements}
                remoteFiles={whiteboardFiles}
                onBroadcast={broadcastWhiteboard}
                onSceneApi={onBoardSceneApi}
                roomName={roomName}
                isVip={isVip}
                isAdmin={userRole === 'ADMIN'}
              />
            </div>
          </div>
        )
      }

      if (callTest.mode === 'chess') {
        return (
          <div key="__test__" className={`${styles.tile} ${styles.tileLarge} ${styles.testTileLarge}`}>
            <div className={styles.testTileContent}>
              <CallChess
                state={chessState}
                isOwner={isOwner}
                onMove={moveChess}
                onSetPosition={setChessFen}
                onSetMoveAllowed={setChessMoveAllowed}
              />
            </div>
          </div>
        )
      }

      // ── Test mode ────────────────────────────────────────────────────────
      return (
        <div key="__test__" className={`${styles.tile} ${styles.tileLarge} ${styles.testTileLarge}`}>
          <div className={styles.tileMeta}>
            <span className={styles.tileName}>📋 {callTest.title}</span>
          </div>
          <div className={styles.testTileContent}>
            {isOwner ? (
              <CallTestTeacherView
                blocks={callTest.blocks}
                title={callTest.title}
                studentProgress={callTestProgress}
                studentCount={total}
                isOneOnOne={isOneOnOne}
                studentIdentity={students[0]?.identity}
                participants={students.map(p => p.identity)}
                onStop={stopTest}
                onHide={hideTest}
              />
            ) : (
              <CallTestStudentView
                blocks={callTest.blocks}
                title={callTest.title}
                onAnswer={(blockId, answer) =>
                  broadcastChunked({ type: 'call_test_answer', blockId, answer: serializeAnswer(answer as StudentAnswer) })
                }
                onSubmit={(answers: AnswerRecord) => {
                  setLocalTestSubmitted(true)
                  broadcastChunked({ type: 'call_test_submit', answers })
                }}
                submitted={localTestSubmitted}
              />
            )}
          </div>
        </div>
      )
    }

    // Small preview tile
    const tileIcon = callTest.mode === 'chess' ? <ChessKnight size={28} aria-hidden /> : callTest.mode === 'whiteboard' ? '🎨' : '📋'
    return (
      <div
        key="__test__"
        className={`${styles.tile} ${styles.testTileSmall}`}
        onClick={restoreTest}
      >
        <div className={styles.noVideo}>
          <div className={styles.testTileIcon}>{tileIcon}</div>
        </div>
        <div className={styles.testTilePreviewMeta}>
          <span className={styles.testTilePreviewTitle}>{callTest.mode === 'chess' ? tc('title') : callTest.title}</span>
          {isOwner && total > 0 && !isBoardMode && (
            <span className={styles.testTilePreviewProgress}>{submitted}/{total} сдали</span>
          )}
        </div>
      </div>
    )
  }

  // ── Test picker modal ─────────────────────────────────────────────────────
  const renderTestPickerModal = () => {
    return (
      <div className={styles.testPickerOverlay}>
        <div className={styles.testPickerModal}>
          <div className={styles.testPickerHeader}>
            <p className={styles.testPickerTitle}>Запустить тест</p>
            <button className={styles.testPickerClose} onClick={() => setShowTestPicker(false)}>✕</button>
          </div>

          <div className={styles.testPickerTabs}>
            <button
              className={`${styles.testPickerTab} ${testPickerTab === 'list' ? styles.testPickerTabActive : ''}`}
              onClick={() => setTestPickerTab('list')}
            >Мои тесты</button>
            <button
              className={`${styles.testPickerTab} ${testPickerTab === 'quick' ? styles.testPickerTabActive : ''}`}
              onClick={() => setTestPickerTab('quick')}
            >Быстрый тест</button>
            <button
              className={`${styles.testPickerTab} ${testPickerTab === 'board' ? styles.testPickerTabActive : ''}`}
              onClick={() => setTestPickerTab('board')}
            >🎨 Доска</button>
          </div>

          <div className={styles.testPickerBody}>
            {testPickerTab === 'list' && (
              <div className={styles.testList}>
                {pickerLoading && <p className={styles.testListEmpty}>Загрузка...</p>}
                {!pickerLoading && pickerTests.length === 0 && (
                  <p className={styles.testListEmpty}>Нет тестов. Создайте тест в конструкторе.</p>
                )}
                {pickerTests.map(t => (
                  <div key={t.id} className={styles.testListItem}>
                    <div>
                      <div className={styles.testListName}>{t.title}</div>
                      <div className={styles.testListMeta}>{t.content.blocks.length} блоков</div>
                    </div>
                    <button
                      className={styles.testLaunchBtn}
                      onClick={() => launchTest(t.id, t.title, t.content.blocks)}
                    >▶ Запустить</button>
                  </div>
                ))}
              </div>
            )}

            {testPickerTab === 'quick' && (
              <QuickTestBuilder onLaunch={(blocks) => launchTest(null, 'Быстрый тест', blocks)} />
            )}

            {testPickerTab === 'board' && (
              <div className={styles.boardLaunchTab}>
                <div className={styles.boardLaunchIcon}>🎨</div>
                <p className={styles.boardLaunchDesc}>
                  Откройте общую доску для рисования — все участники увидят её в реальном времени.
                </p>
                <button className={styles.testLaunchBtn} onClick={launchWhiteboard}>
                  ▶ Открыть доску
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  // ── Controls bar (opaque, full-width, normal flow) ──────────────────────────
  const renderControls = () => (
    <>
      <div className={styles.controlbar}>
        {/* Left: layout + teacher tools + share */}
        <div className={styles.cbGroupLeft}>
          {isMainSpeaker && (
            <button
              className={styles.cbTool}
              onClick={() => changeLayout(LAYOUTS[(LAYOUTS.indexOf(layout) + 1) % LAYOUTS.length])}
              data-tip={t('layoutTooltip') ?? 'Сменить расположение камер'}
            >
              {LAYOUT_ICONS[layout]}
              {LAYOUT_LABELS[layout]}
            </button>
          )}
          <button
            className={`${styles.cbTool} ${copied ? styles.cbToolActive : ''}`}
            onClick={shareLink}
            data-tip={t('linkTooltip')}
          >
            {copied ? <IconCheck /> : <IconLink />}
            {copied ? t('linkCopied') : t('link')}
          </button>
          {isOwner && !callTest && (
            <>
              <button className={styles.cbTool} onClick={openTestPicker} data-tip={t('test')}>
                <IconClipboard /> {t('test')}
              </button>
              <button className={styles.cbTool} onClick={launchWhiteboard} data-tip={t('whiteboard')}>
                <IconPalette /> {t('whiteboard')}
              </button>
              {subjectSlug === 'chess' && (
                <button className={styles.cbTool} onClick={launchChess} data-tip={tc('button')}>
                  <ChessKnight size={16} aria-hidden /> {tc('button')}
                </button>
              )}
            </>
          )}
          {callTest && (
            <button
              className={`${styles.cbTool} ${mainSpeaker === '__test__' ? styles.cbToolActive : ''}`}
              onClick={() => { setMainSpeaker('__test__'); broadcast({ type: 'speaker', identity: '__test__' }) }}
            >
              {callTest.mode === 'chess' ? <ChessKnight size={16} aria-hidden /> : callTest.mode === 'whiteboard' ? <IconPalette /> : <IconClipboard />}
              {callTest.mode === 'chess' ? tc('title') : callTest.title}
            </button>
          )}
        </div>

        {/* Center: media controls */}
        <div className={styles.cbGroupCenter}>
          {room.videoDevices.length > 1 && (
            <button className={`${styles.cbRound} ${styles.extraCamera}`} onClick={handleSwitchCamera} data-tip={t('switchCamTooltip')}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/>
                <path d="M7 22l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>
              </svg>
              {t('short_flip')}
            </button>
          )}
          <button
            className={`${styles.cbRound} ${!room.micEnabled ? styles.cbRoundOff : ''}`}
            onClick={toggleMic}
            aria-pressed={room.micEnabled}
            data-tip={room.micEnabled ? t('micTooltipOn') : t('micTooltipOff')}
          >
            {room.micEnabled ? <IconMicOn /> : <IconMicOff />}
            {t('short_mic')}
          </button>
          <button
            className={`${styles.cbRound} ${!room.camEnabled ? styles.cbRoundOff : ''}`}
            onClick={toggleCam}
            aria-pressed={room.camEnabled}
            data-tip={room.camEnabled ? t('camTooltipOn') : t('camTooltipOff')}
          >
            {room.camEnabled ? <IconCam /> : <IconCamOff />}
            {t('short_cam')}
          </button>
          <button className={`${styles.cbRound} ${styles.extraCamera}`} onClick={handleReloadCamera} data-tip={t('reloadCamTooltip')}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/>
            </svg>
            {t('short_resetCam')}
          </button>
          <button
            className={`${styles.cbRound} ${screenShareEnabled ? styles.cbRoundActive : ''}`}
            onClick={handleToggleScreenShare}
            aria-pressed={screenShareEnabled}
            data-tip={screenShareEnabled ? t('screenShareStopTooltip') : t('screenShareTooltip')}
          >
            {screenShareEnabled ? <IconScreenShareOff /> : <IconScreenShare />}
            {t('short_screen')}
          </button>
          <button ref={moreBtnRef} className={styles.cbMore} onClick={() => setShowMore(true)} aria-label={t('short_more')}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round">
              <circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>
            </svg>
            {t('short_more')}
          </button>
        </div>

        {/* Right: invite + notes + leave */}
        <div className={styles.cbGroupRight}>
          {isOwner && !callTest && (
            <button className={styles.cbTool} onClick={() => { setShowInviteModal(true); setInviteFeedback(null) }} data-tip={t('invite')}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
                <circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="16" y1="11" x2="22" y2="11"/>
              </svg>
              {t('invite')}
            </button>
          )}
          <button
            ref={notesBtnRef}
            className={`${styles.cbNotes} ${showNotes ? styles.cbNotesActive : ''}`}
            onClick={() => setShowNotes(n => !n)}
            data-tip={!transcription.browserHasSpeech ? t('notesChrome') : t('notesTooltip')}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 5h16v14H4z"/><path d="M8 9h8M8 13h5"/>
            </svg>
            {t('notes')}
          </button>
          <button className={styles.cbEnd} onClick={leaveRoom} data-tip={t('leaveTooltip')}>
            <IconPhone />
            {t('short_leave')}
          </button>
        </div>
      </div>

      {/* Mobile "more" bottom sheet */}
      {showMore && (
        <div className={styles.moreSheetBackdrop} onClick={e => { if (e.target === e.currentTarget) setShowMore(false) }}>
          <div className={styles.moreSheet}>
            <div className={styles.moreGrip} />
            <div className={styles.moreSheetTitle}>{t('short_more')}</div>
            <button className={styles.moreItem} onClick={() => { setShowMore(false); shareLink() }}><IconLink /> {t('linkTooltip')}</button>
            {room.videoDevices.length > 1 && <button className={styles.moreItem} onClick={() => { setShowMore(false); handleSwitchCamera() }}>{t('switchCam')}</button>}
            <button className={styles.moreItem} onClick={() => { setShowMore(false); handleReloadCamera() }}>{t('reloadCamTooltip')}</button>
            {isOwner && !callTest && (
              <>
                <button className={styles.moreItem} onClick={() => { setShowMore(false); openTestPicker() }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
                  {t('test')}
                </button>
                <button className={styles.moreItem} onClick={() => { setShowMore(false); launchWhiteboard() }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="14" rx="2"/><path d="M8 21h8M12 18v3"/></svg>
                  {t('whiteboard')}
                </button>
                {subjectSlug === 'chess' && (
                  <button className={styles.moreItem} onClick={() => { setShowMore(false); launchChess() }}>
                    <ChessKnight aria-hidden />
                    {tc('button')}
                  </button>
                )}
                <button className={styles.moreItem} onClick={() => { setShowMore(false); setShowInviteModal(true); setInviteFeedback(null) }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="16" y1="11" x2="22" y2="11"/></svg>
                  {t('invite')}
                </button>
              </>
            )}
            <button className={styles.moreItem} onClick={() => { setShowMore(false); setShowNotes(n => !n) }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v14H4z"/><path d="M8 9h8M8 13h5"/></svg>
              {t('notes')}
            </button>
            <button className={`${styles.moreItem} ${styles.moreDanger}`} onClick={() => { setShowMore(false); leaveRoom() }}>
              <IconPhone />
              {t('leave')}
            </button>
          </div>
        </div>
      )}
    </>
  )

  // ── Screen share panel ────────────────────────────────────────────────────
  const renderScreenSharePanel = () => {
    if (!sharingIdentity) return null
    const isLocal = sharingIdentity === userName
    return (
      <div className={styles.screenSharePanel}>
        <div className={styles.screenShareHeader}>
          <span>
            {isLocal ? 'Вы демонстрируете экран' : `${sharingIdentity} демонстрирует экран`}
          </span>
          {isLocal && (
            <button className={styles.screenShareStopBtn} onClick={handleToggleScreenShare}>
              Остановить
            </button>
          )}
        </div>
        <video
          id={`ss-${sharingIdentity}`}
          className={styles.screenShareVideo}
          autoPlay
          playsInline
          muted={isLocal}
          disablePictureInPicture
        />
      </div>
    )
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div ref={pageRef} className={styles.page}>
      {!room.connected ? (
        <div className={styles.lobby}>
          <div className={styles.lobbyCard}>
            {limitBlocked ? (
              <>
                <div className={styles.limitBlockedIcon}>🔒</div>
                <h1 className={styles.limitBlockedTitle}>Комната заполнена</h1>
                <p className={styles.limitBlockedDesc}>
                  В бесплатных комнатах не более 3 участников одновременно.
                  <br />Владелец комнаты может подключить VIP для увеличения лимита.
                </p>
                <button className={styles.lobbyBackBtn} onClick={() => router.back()}>← Назад</button>
              </>
            ) : (
              <>
                <div className={styles.lobbyIcon}><IconVideo /></div>
                <h1 className={styles.lobbyTitle}>Видео-звонок</h1>
                <p className={styles.lobbySubtitle}>{autoJoinRoom ? `Подключаемся к «${autoJoinRoom}»...` : 'Введите название комнаты'}</p>
                <div className={styles.lobbyUser}><span className={styles.lobbyDot} />{userName}</div>
                {room.status && <p className={styles.lobbyStatus}>{room.status}</p>}
                {room.status?.startsWith('Ошибка') && (
                  <button className={styles.lobbyRetryBtn} onClick={joinRoom}>Повторить</button>
                )}
              </>
            )}
          </div>
        </div>
      ) : (
        <div className={styles.call}>
          {(isMobile || isDev) && (
            <>
              <button className={styles.mobileLogBtn} onClick={() => setShowLogs(v => !v)}>
                {showLogs ? '✕' : '🪲'} {debugChunks > 0 ? `${debugChunks}✓` : 'лог'}
              </button>
              {showLogs && (
                <div className={styles.mobileLogPanel}>
                  <div className={styles.mobileLogHeader}>
                    <span>agent: {room.agentIdentity ?? '—'}</span>
                    <span>chunks: {debugChunks}</span>
                    <span>SR: {transcription.browserHasSpeech ? 'yes' : 'no'}</span>
                    {transcription.srError && <span style={{color:'#f87171'}}>{transcription.srError}</span>}
                  </div>
                  <div className={styles.mobileLogDivider}>── data-channel ──</div>
                  {debugMsgs.length === 0
                    ? <div className={styles.mobileLogEmpty}>нет сообщений</div>
                    : debugMsgs.map((m, i) => <div key={i} className={styles.mobileLogLine}>{m}</div>)
                  }
                  <div className={styles.mobileLogDivider}>── room events ──</div>
                  {room.debugLog.length === 0
                    ? <div className={styles.mobileLogEmpty}>нет событий</div>
                    : room.debugLog.map((m, i) => (
                      <div key={i} className={`${styles.mobileLogLine} ${m.toLowerCase().includes('error') ? styles.mobileLogErr : ''}`}>{m}</div>
                    ))
                  }
                </div>
              )}
            </>
          )}
          <div className={styles.topBar}>
            <div className={styles.topBarLeft}>
              <span className={styles.topDot} />
              <span className={styles.topRoom}>{roomName}</span>
              {topic && <span className={styles.topTopic}>{topic}</span>}
              {room.status && !room.status.startsWith('Ошибка') && <span className={styles.topStatus}>{room.status}</span>}
              {(callTest?.mode === 'whiteboard' || callTest?.mode === 'chess') && mainSpeaker === '__test__' && (
                <div className={styles.topWbControls}>
                  <span className={styles.topWbLabel}>{callTest.mode === 'chess' ? tc('title') : '🎨 Доска'}</span>
                  <button
                    className={styles.topWbBtn}
                    onClick={isOwner ? hideTest : localHideWhiteboard}
                    title={callTest.mode === 'chess' ? tc('minimize_hint') : 'Свернуть доску'}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="4 14 10 14 10 20" /><polyline points="20 10 14 10 14 4" />
                      <line x1="14" y1="10" x2="21" y2="3" /><line x1="3" y1="21" x2="10" y2="14" />
                    </svg>
                    {callTest.mode === 'chess' ? tc('minimize') : 'Свернуть'}
                  </button>
                  {isOwner && (
                    <button
                      className={`${styles.topWbBtn} ${styles.topWbStop}`}
                      onClick={callTest.mode === 'chess' ? stopChess : stopTest}
                      title={callTest.mode === 'chess' ? tc('close_hint') : 'Завершить доску'}
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                      {callTest.mode === 'chess' ? tc('close') : 'Завершить'}
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className={styles.topBarRight}>
              <span className={styles.topUser}>{userName}</span>
              {isOwner && <span className={styles.topOwner}><IconCrown /> Владелец</span>}
              {!isOwner && isMainSpeaker && <span className={styles.topSpeaker}><IconMicOn /> Главный</span>}
            </div>
          </div>

          <div className={styles.videoArea}>
            {renderVideo()}
            {renderScreenSharePanel()}
            <CallNotesPanel
              open={showNotes}
              onClose={closeNotes}
              roomName={roomName}
              status={isOwner ? notesStatus : remoteNotesStatus}
              docVersion={isOwner ? notesStatus.docVersion : remoteDocVersion}
              transcriptTab={showNotes ? renderTranscript() : null}
            />
          </div>
          {!barCollapsed && renderControls()}
          <button
            className={`${styles.barToggle} ${barCollapsed ? styles.barToggleCollapsed : ''}`}
            onClick={() => setBarCollapsed(v => !v)}
            aria-label={barCollapsed ? 'Показать меню' : 'Скрыть меню'}
            title={barCollapsed ? 'Показать меню' : 'Скрыть меню'}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
        </div>
      )}

      {toast && (
        <div className={`${styles.toast} ${toast.loading ? styles.toastLoading : styles.toastDone}`}>
          {toast.loading && <span className={styles.toastSpinner} />}
          {!toast.loading && (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {showSummary && renderSummaryModal()}
      {showTestPicker && renderTestPickerModal()}

      {showAnalyzing && (
        <div className={styles.summaryOverlay}>
          <div className={styles.summaryModal}>
            <h2 className={styles.summaryTitle}>Анализ урока…</h2>
            <p style={{ fontSize: 13, color: '#868897', textAlign: 'center', margin: '4px 0 0' }}>
              Обнаруживаем ошибки и исправления
            </p>
            <div className={styles.analyzingSpinner} />
          </div>
        </div>
      )}

      {showErrorConfirm && renderErrorConfirmModal()}

      {showInviteModal && (
        <div className={styles.inviteOverlay} onClick={(e) => { if (e.target === e.currentTarget) { setShowInviteModal(false); setInviteFeedback(null) } }}>
          <div className={styles.inviteCard}>
            <div className={styles.inviteHeader}>
              <span className={styles.inviteTitle}>Пригласить в комнату</span>
              <button className={styles.inviteCloseBtn} onClick={() => { setShowInviteModal(false); setInviteFeedback(null) }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>

            <input
              className={styles.inviteEmailInput}
              type="email"
              placeholder="Email пользователя"
              value={inviteEmail}
              onChange={e => { setInviteEmail(e.target.value); setInviteFeedback(null) }}
              onKeyDown={e => { if (e.key === 'Enter') handleSendInvite() }}
            />

            {inviteStudents.length > 0 && (
              <div>
                <p className={styles.inviteStudentsSectionTitle}>Мои ученики</p>
                <div className={styles.inviteStudentsList}>
                  {inviteStudents.map(s => (
                    <div key={s.id} className={styles.inviteStudentRow} onClick={() => setInviteEmail(s.email)}>
                      {s.avatarUrl
                        ? <Image src={s.avatarUrl} alt={s.name} width={32} height={32} className={styles.inviteStudentAvatar} />
                        : <div className={styles.inviteStudentAvatarFallback}>{s.name[0]?.toUpperCase()}</div>
                      }
                      <span className={styles.inviteStudentName}>{s.name}</span>
                      <span className={styles.inviteStudentEmail}>{s.email}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {inviteFeedback && (
              <p className={`${styles.inviteFeedback} ${inviteFeedback.ok ? styles.inviteFeedbackOk : styles.inviteFeedbackErr}`}>
                {inviteFeedback.msg}
              </p>
            )}

            <button className={styles.inviteSendBtn} onClick={handleSendInvite} disabled={inviteSending || !inviteEmail.trim()}>
              {inviteSending ? 'Отправляем...' : 'Отправить приглашение'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
