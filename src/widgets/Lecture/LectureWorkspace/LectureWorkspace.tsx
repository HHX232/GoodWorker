'use client'

import type { Editor } from '@tiptap/core'
import { useEditorState } from '@tiptap/react'
import {
  AlertTriangleIcon, AudioLinesIcon, CameraIcon, ChevronLeftIcon, PenToolIcon, CloudOffIcon, CrownIcon, DownloadIcon, FileTextIcon, FolderInputIcon, MicIcon, NotebookPenIcon,
  Grid3X3Icon, AlignJustifyIcon, Settings2Icon, PrinterIcon, ScrollTextIcon, Share2Icon, SparklesIcon, SquareIcon, WandSparklesIcon,
} from 'lucide-react'
import Link from 'next/link'
import { authLink } from '@/shared/lib/authReturn'
import { requestClaim, importDraft } from '../Draft/storage'
import { useTranslations } from 'next-intl'
import { sendSiteActivity } from '@/shared/lib/sendSiteActivity'
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { collectNotes } from '../editor/docOps'
import { ShareLinks } from './ShareLinks'
import { LECTURE_BALANCE_EVENT, watchLectureBalance, type BalanceShortfall } from '../billing'
import { LectureBalanceModal } from '../LectureBalanceModal/LectureBalanceModal'
import { LectureEditor } from '../editor/LectureEditor'
import { lectureRecorder } from '../recorder/lectureRecorder'
import { AiOrb, type OrbMode } from '../ui/AiOrb'
import { FormatPanel } from '../ui/FormatPanel'
import { PhotoMergeDialog } from '../editor/PhotoMergeDialog'
import { ContextBar } from './ContextBar'
import { boardAccess } from '../board/BoardView'
import { TranscriptModal } from './TranscriptModal'
import { formatClock } from './format'
import { useLectureSession } from './useLectureSession'
import styles from './LectureWorkspace.module.scss'

const patterns = ['plain', 'grid', 'lines', 'dots'] as const
const defaultPaper = { kind: 'plain' as typeof patterns[number], grid: 15, lines: 30, dots: 15, weight: 1, opacity: 35, margin: true }

function paperStyle(paper: typeof defaultPaper) {
  if (paper.kind === 'plain') return
  const step = paper[paper.kind]
  const stroke = `#378cda${Math.round(paper.opacity * 2.55).toString(16).padStart(2, '0')}`
  const rule = `transparent calc(100% - ${paper.weight}px), ${stroke} 0`
  const horizontal = `linear-gradient(${rule})`
  const pattern = {
    lines: horizontal,
    grid: `${horizontal}, linear-gradient(90deg, ${rule})`,
    dots: `radial-gradient(circle, ${stroke} ${paper.weight}px, transparent ${paper.weight + 0.5}px)`,
  }
  return {
    '--paper-pattern': pattern[paper.kind],
    '--paper-step': step + 'px',
    '--paper-leading': step * Math.ceil(24 / step) + 'px',
    '--paper-margin': paper.margin ? 'clamp(14px, 3vw, 40px)' : '0px',
    '--paper-red': paper.margin ? '#eea19a' : 'transparent',
  } as CSSProperties
}

/** Matches the photo-merge API's limit (MAX_PHOTOS in photoInput.ts). */
const MAX_BOARD_PHOTOS = 6

/**
 * /lecture/[id] — three columns (after the Scribe reference):
 *   left   — the AI orb (what the AI is doing right now), recording and AI controls, live transcript;
 *   centre — the document card;
 *   right  — recording stats and price, export (files / Word / PDF / audio), text tools, notes.
 * Below 1100px the columns stack: a compact recording bar, the document, then the panels.
 */
export function LectureWorkspace({ lectureId, guest=false, signedIn=true }: { lectureId: string; guest?:boolean; signedIn?:boolean }) {
  const t = useTranslations('lecture')
  const s = useLectureSession(lectureId, t as unknown as (k: string, v?: Record<string, string | number>) => string,guest)
  const gate = useRef<HTMLDialogElement>(null)
  const openGate = () => {
    if(signedIn) {requestClaim(lectureId);void importDraft(lectureId).then(()=>location.reload()).catch(()=>toast.error('Сохранить не удалось. Попробуйте ещё раз.'));return}
    gate.current?.showModal()
  }
  const [paper, setPaper] = useState(defaultPaper)
  const [settings, setSettings] = useState(false)
  const updatePaper = (patch: Partial<typeof defaultPaper>) => {
    if (paper.kind === 'plain' && patch.kind && patch.kind !== 'plain') sendSiteActivity('notes_paper')
    setPaper({ ...paper, ...patch })
  }
  const [editor, setEditor] = useState<Editor | null>(null)
  const [transcriptOpen, setTranscriptOpen] = useState(false)
  const [exporting, setExporting] = useState<null | 'files' | 'word'>(null)
  const [mergeFiles, setMergeFiles] = useState<File[] | null>(null)
  // ≤1100px the side rails become one slide-out drawer with two tabs.
  const [drawer, setDrawer] = useState<'ai' | 'tools'>('ai')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const boardInput = useRef<HTMLInputElement>(null)
  const pageRef = useRef<HTMLDivElement>(null)
  // Wallet: any /api/lecture/* 402 (a new minute, or an AI call — auto-notes
  // included) stops the recording and opens one modal (billing.ts). Several
  // 402s at once keep the gift and "was recording" of whichever carried them.
  const [shortfall, setShortfall] = useState<BalanceShortfall | null>(null)
  useEffect(() => {
    const recordingHere = () => {
      const st = lectureRecorder.getState()
      return st.lectureId === lectureId && (st.status === 'recording' || st.status === 'starting')
    }
    const undo = watchLectureBalance(recordingHere)
    const onShort = (e: Event) => {
      const detail = (e as CustomEvent<BalanceShortfall>).detail
      if (recordingHere()) void lectureRecorder.stop()
      setShortfall(prev => ({ ...detail, giftCents: Math.max(prev?.giftCents ?? 0, detail.giftCents), wasRecording: !!prev?.wasRecording || detail.wasRecording }))
    }
    window.addEventListener(LECTURE_BALANCE_EVENT, onShort)
    return () => { undo(); window.removeEventListener(LECTURE_BALANCE_EVENT, onShort) }
  }, [lectureId])
  const loaded = !!s.lecture && s.initialDoc !== undefined

  // Desktop: the page fills exactly the screen under the site header (see
  // .page in the SCSS) — how far down it starts is measured, not guessed.
  useEffect(() => {
    const el = pageRef.current
    if (!el) return
    const measure = () => el.style.setProperty('--lecture-top', `${Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY))}px`)
    measure()
    const late = setTimeout(measure, 600)
    window.addEventListener('resize', measure)
    return () => { clearTimeout(late); window.removeEventListener('resize', measure) }
  }, [loaded])

  const onReady = useCallback((e: Editor) => { setEditor(e); s.onEditorReady(e) }, [s])

  const docStats = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      if (!e) return { words: 0, formulas: 0, notes: [] as ReturnType<typeof collectNotes> }
      let formulas = 0
      e.state.doc.descendants(n => { if (n.type.name === 'mathInline' || n.type.name === 'mathBlock') formulas++ })
      const words = e.state.doc.textContent.split(/\s+/).filter(Boolean).length
      return { words, formulas, notes: collectNotes(e.state.doc) }
    },
  })

  const rec = s.recorder
  const recording = s.isRecordingHere
  const elapsed = recording ? rec.elapsedMs : s.lecture?.recordedMs ?? 0
  const hasAudio = useMemo(() => s.chunks.some(c => c.hasAudio), [s.chunks])
  const canUseAi = s.access
  // The board block's own VIP tools (AI formula etc.) read this — node views sit outside these props.
  useEffect(() => { boardAccess.isVip = s.access; boardAccess.isAdmin = s.isAdmin }, [s.access, s.isAdmin])

  const orbMode: OrbMode =
    rec.error && rec.lectureId === lectureId ? 'error'
      : s.issue === 'offline' ? 'offline'
      : s.lecture?.status === 'FINALIZING' || s.refining ? 'finalizing'
      : s.structuring || s.stopping ? 'thinking'
      : recording ? 'listening'
      : 'idle'

  const status =
    orbMode === 'error' ? t('stateError')
      : orbMode === 'offline' ? t('stateOffline', { n: s.queued })
      : orbMode === 'finalizing' ? (s.refining ? t('stateRefining') : t('stateFinalizing'))
      : s.stopping ? t('stateStopping')
      : s.structuring ? t('stateStructuring')
      : s.issue === 'balance' && !recording ? t('stateNoBalance')
      : recording ? (s.issue === 'busy' || s.issue === 'stt' ? t('stateSttBusy') : t('stateListening'))
      : s.lecture?.status === 'READY' ? t('stateReady')
      : t('stateIdle')

  const pending = s.pendingRange()

  const exportDocx = async (save: boolean) => {
    if(guest){openGate();return}
    setExporting(save ? 'files' : 'word')
    try {
      await s.flushSave()
      const res = await fetch(`/api/lecture/${lectureId}/export`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ save }) })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? 'EXPORT_FAILED')
      }
      if (save) {
        const data = await res.json()
        s.refreshFile()
        toast.success(t(data.audio === 'pending' ? 'savedToFilesAudio' : 'savedToFiles'), { action: { label: t('openFiles'), onClick: () => { window.location.href = data.where === 'drive' ? `/files?tab=mine&folder=${data.file.folderId ?? ''}` : `/files?folder=${data.file.folderId ?? ''}` } } })
      } else {
        const blob = await res.blob()
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob)
        a.download = `${s.lecture?.title || 'lecture'}.docx`
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 5000)
      }
    } catch (e) {
      const code = e instanceof Error ? e.message : ''
      toast.error(code === 'VIP_REQUIRED' ? t('vipOnly') : code === 'QUOTA_EXCEEDED' ? t('quotaExceeded') : t('exportFailed'))
    } finally {
      setExporting(null)
    }
  }

  const printPdf = () => {
    document.body.classList.add('lecture-print')
    const done = () => { document.body.classList.remove('lecture-print'); window.removeEventListener('afterprint', done) }
    window.addEventListener('afterprint', done)
    setTimeout(() => window.print(), 50)
  }

  if (s.loadError) {
    return (
      <div className={styles.center}>
        <p>{t('loadFailed')}</p>
        <Link href="/lecture" className={styles.linkBtn}>{t('backToList')}</Link>
      </div>
    )
  }
  if (!s.lecture || s.initialDoc === undefined) return <div className={styles.page}><div className={styles.loadingCard} aria-busy="true" /></div>

  const lecture = s.lecture
  // Wallet build: what was actually charged (wallet dollars); otherwise the metered estimate in ₽.
  const cost = '$' + ((lecture.chargedCents ?? 0) / 100).toFixed(2)
  const liveChunks = s.chunks.slice(-5)

  const recordButton = guest
    ? <button className={styles.recBtn} onClick={openGate}><MicIcon size={17}/> {t('start')}</button>
    : recording
    ? <button type="button" className={`${styles.recBtn} ${styles.recStop}`} onClick={s.stopRecording} disabled={s.stopping}><SquareIcon size={16} fill="currentColor" /> {t('stop')}</button>
    : <button type="button" className={styles.recBtn} onClick={s.startRecording} disabled={!s.access || !s.sttConfigured || s.stopping || lecture.status === 'FINALIZING'}>
        <MicIcon size={17} /> {lecture.recordedMs > 0 ? t('resume') : t('start')}
      </button>

  const drawerTabs = (
    <div className={styles.drawerTabs} role="tablist" aria-label={t('panels')}>
      <button type="button" role="tab" aria-selected={drawer === 'ai'} className={drawer === 'ai' ? styles.drawerTabOn : ''} onClick={() => setDrawer('ai')}><SparklesIcon size={15} /> {t('tabAi')}</button>
      <button type="button" role="tab" aria-selected={drawer === 'tools'} className={drawer === 'tools' ? styles.drawerTabOn : ''} onClick={() => setDrawer('tools')}><PenToolIcon size={15} /> {t('tabTools')}</button>
    </div>
  )

  return (
    <div ref={pageRef} className={`${styles.page} ${drawerOpen ? styles.drawerIsOpen : ''}`}>
      {guest && <dialog ref={gate} className={styles.guestModal} aria-labelledby="guest-login-title">
        <h2 id="guest-login-title">Сохранить конспект</h2><p>После входа конспект со всеми правками появится в ваших лекциях.</p>
        <div>{(['/register','/login'] as const).map(href=><Link key={href} href={authLink(href,'/lecture/'+lectureId)} onClick={()=>requestClaim(lectureId)}>{href==='/login'?'Войти':'Зарегистрироваться'}</Link>)}</div>
        <form method="dialog"><button>Продолжить редактирование</button></form>
      </dialog>}
      {shortfall && <LectureBalanceModal giftCents={shortfall.giftCents} wasRecording={shortfall.wasRecording} onContinue={() => void s.startRecording()} onClose={() => setShortfall(null)} />}
      {/* ≤1100px: the edge tab that slides the rails in, and the dimmed page behind them */}
      <button
        type="button"
        className={`${styles.drawerToggle} ${drawerOpen ? styles.drawerToggleOpen : ''}`}
        onClick={() => setDrawerOpen(v => !v)}
        aria-label={drawerOpen ? t('panelsHide') : t('panelsShow')}
        aria-expanded={drawerOpen}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="15 6 9 12 15 18" /></svg>
      </button>
      {drawerOpen && <div className={styles.drawerBackdrop} onClick={() => setDrawerOpen(false)} />}

      {/* ≤1100px: recording stays on top of the document, outside the drawer */}
      <div className={styles.mobileRec}>
        <div className={styles.mobileRecClock}>
          <span className={`${styles.recDot} ${recording ? styles.recDotOn : ''}`} />
          <strong>{formatClock(elapsed)}</strong>
          <small>{status}</small>
        </div>
        {recordButton}
      </div>

      <div className={styles.grid}>
        {/* ── Left: AI orb + controls (drawer tab «ИИ» on small screens) ── */}
        <aside className={`${styles.left} ${drawerOpen && drawer === 'ai' ? styles.drawerShown : ''}`}>
          {drawerTabs}
          <Link href="/lecture" className={styles.back}><ChevronLeftIcon size={16} /> {t('allLectures')}</Link>
          <div className={styles.orbBlock}>
            <AiOrb mode={orbMode} level={recording ? rec.level : 0} size={176} label={status} />
            <div className={styles.orbInfo}>
              <div className={styles.clock}>{formatClock(elapsed)}</div>
              <div className={styles.status}>{status}</div>
            </div>
          </div>

          <div className={styles.controls}>
            {recordButton}
            {!guest && !s.access && <Link href="/vip" className={styles.vipNote}><CrownIcon size={14} /> {t('vipRequired')}</Link>}
            {s.access && !s.sttConfigured && <p className={styles.warn}><AlertTriangleIcon size={14} /> {t('sttNotConfigured')}</p>}
          </div>

          {!guest && <div className={styles.aiControls}>
            <div className={styles.railLabel}><SparklesIcon size={13} /> {t('aiControls')}</div>
            <button type="button" className={styles.photoBtn} disabled={!canUseAi || !editor} onClick={() => boardInput.current?.click()}>
              <span className={styles.photoBtnIcon}><CameraIcon size={18} /></span>
              <span className={styles.photoBtnText}>
                <strong>{t('processPhoto')}</strong>
                <small>{t('processPhotoSub')}</small>
              </span>
            </button>
            {/* Several shots at once (a long board, both halves) — no `capture`, so phones offer the gallery too. */}
            <input
              ref={boardInput}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={e => {
                const list = [...(e.target.files ?? [])]
                if (list.length > MAX_BOARD_PHOTOS) toast.warning(t('photosTooMany', { n: MAX_BOARD_PHOTOS }))
                if (list.length) setMergeFiles(list.slice(0, MAX_BOARD_PHOTOS))
                e.target.value = ''
              }}
            />
            <div className={styles.compressRow}>
              <span className={styles.compressLabel}>{t('compression')}</span>
              <div className={styles.compressTabs} role="tablist" aria-label={t('compression')}>
                {(['none', 'medium', 'strong'] as const).map(c => (
                  <button key={c} type="button" role="tab" aria-selected={s.compression === c} className={s.compression === c ? styles.compressOn : ''} onClick={() => s.setCompression(c)} title={t(`compressionHint_${c}`)}>
                    {t(`compression_${c}`)}
                  </button>
                ))}
              </div>
            </div>
            <div className={styles.compressRow}>
              <span className={styles.compressLabel}>{t('language')}</span>
              <div className={styles.compressTabs} role="tablist" aria-label={t('language')}>
                {(['ru', 'en', 'auto'] as const).map(l => (
                  <button key={l} type="button" role="tab" aria-selected={lecture.language === l} className={lecture.language === l ? styles.compressOn : ''} onClick={() => s.setLanguage(l)} title={t(`languageHint_${l}`)}>
                    {t(`language_${l}`)}
                  </button>
                ))}
              </div>
            </div>
            <label className={styles.switchRow}>
              <span>{t('autoStructure')}</span>
              <input type="checkbox" className={styles.switch} checked={s.autoStructure} onChange={e => { s.setAutoStructure(e.target.checked); if (e.target.checked) s.structureNow() }} />
            </label>
            <button type="button" className={styles.railBtn} disabled={!pending || s.structuring || !canUseAi} onClick={s.structureNow}>
              <WandSparklesIcon size={15} /> {t('structureNow')}{pending ? <span className={styles.badge}>{formatClock(pending.ms)}</span> : null}
            </button>
            {!recording && lecture.status === 'RECORDING' && lecture.recordedMs > 0 && (
              <button type="button" className={styles.railBtn} disabled={!canUseAi} onClick={s.finalize}>
                <AudioLinesIcon size={15} /> {t('finalizeNow')}
              </button>
            )}
            <label className={styles.switchRow}>
              <span>{t('keepAudio')}<small>{t('keepAudioHint')}</small></span>
              <input type="checkbox" className={styles.switch} checked={lecture.keepAudio} onChange={e => s.setKeepAudio(e.target.checked)} />
            </label>
          </div>

          }
          <div className={styles.feed}>
            <div className={styles.railLabel}><ScrollTextIcon size={13} /> {t('liveTranscript')}</div>
            {liveChunks.length === 0
              ? <p className={styles.feedEmpty}>{recording ? t('feedWaiting') : t('feedEmpty')}</p>
              : liveChunks.map(c => (
                  <p key={c.seq} className={styles.feedLine}>
                    <span className={styles.feedTime}>{formatClock(c.startMs)}</span>
                    {c.text.replace(/⟨\?([^⟩]*)⟩/g, '$1') || '…'}
                  </p>
                ))}
            {s.chunks.length > 0 && <button type="button" className={styles.linkBtn} onClick={() => setTranscriptOpen(true)}>{t('fullTranscript')}</button>}
          </div>

          {rec.wasHidden && recording && (
            <div className={styles.alert} role="alert">
              <AlertTriangleIcon size={15} /> <span>{t('hiddenWarning')}</span>
              <button type="button" onClick={() => lectureRecorder.dismissHiddenWarning()}>{t('ok')}</button>
            </div>
          )}
          {s.queued > 0 && (
            <div className={styles.queue}><CloudOffIcon size={14} /> {t('queued', { n: s.queued })}</div>
          )}
        </aside>

        {/* ── Centre: the document ── */}
        <main data-lecture-scroll className={styles.center}>
          <div className={`${styles.docCard} ${styles.printArea} ${paper.kind !== 'plain' ? styles.paperMode : ''}`} style={paperStyle(paper)}>
            <div className={styles.docHead}>
              <span className={styles.crumb}>{t('crumb')}</span>
              <span className={styles.crumbSep}>/</span>
              <input
                className={styles.titleInput}
                defaultValue={lecture.title}
                placeholder={t('untitled')}
                maxLength={200}
                onBlur={e => { if (e.target.value.trim() !== lecture.title) s.setTitle(e.target.value.trim()) }}
                aria-label={t('titleLabel')}
              />
              {guest && <button className={styles.guestSave} onClick={openGate}>Сохранить</button>}
              <span className={`${styles.saveState} ${s.saveState === 'error' ? styles.saveError : ''}`}>
                {s.saveState === 'saving' ? t('saving') : s.saveState === 'dirty' ? t('unsaved') : s.saveState === 'error' ? t('saveError') : guest ? 'Черновик в браузере' : t('saved')}
              </span>
            </div>
            {lecture.location && (
              <Link className={styles.fileLocation} href={lecture.location.href}>
                <FolderInputIcon size={15} /> {t('inFiles')} / {lecture.location.path}
              </Link>
            )}
            {!guest && <ContextBar raw={lecture.context} onSave={s.setContext} editable />}
            <div className={styles.paperTools}>
              {(['grid', 'lines'] as const).map(kind => (
                <button key={kind} type="button" aria-pressed={paper.kind === kind}
                  onClick={() => updatePaper({ kind: paper.kind === kind ? 'plain' : kind })}>
                  {kind === 'grid' ? <Grid3X3Icon size={17} /> : <AlignJustifyIcon size={17} />}
                  {t(`paper.${kind}`)}
                </button>
              ))}
              <button type="button" aria-expanded={settings} onClick={() => setSettings(!settings)}>
                <Settings2Icon size={17} />{t('paper.settings')}
              </button>
              <button type="button" onClick={printPdf}><PrinterIcon size={17} />PDF</button>
              {settings && (
                <div className={styles.paperSettings}>
                  <label>{t('paper.pattern')}
                    <select value={paper.kind} onChange={e => updatePaper({ kind: e.target.value as typeof paper.kind })}>
                      {patterns.map(kind => <option key={kind} value={kind}>{t(`paper.${kind}`)}</option>)}
                    </select>
                  </label>
                  {paper.kind !== 'plain' && <>
                    {([paper.kind, 'weight', 'opacity'] as const).map(key => (
                      <label key={key}>
                        {t(key === 'weight' ? 'paper.weight' : key === 'opacity' ? 'paper.opacity' : 'paper.spacing')} · {paper[key]}{key === 'opacity' ? '%' : ' px'}
                        <input type="range" min={key === 'weight' ? 1 : key === 'opacity' ? 10 : key === 'lines' ? 24 : 8}
                          max={key === 'weight' ? 3 : key === 'opacity' ? 80 : 48}
                          value={paper[key]} onChange={e => updatePaper({ [key]: e.target.valueAsNumber })} />
                      </label>
                    ))}
                    <label><input type="checkbox" checked={paper.margin} onChange={e => updatePaper({ margin: e.target.checked })} /> {t('paper.margin')}</label>
                    <button type="button" onClick={() => setPaper({ ...defaultPaper, kind: paper.kind })}>{t('paper.reset')}</button>
                  </>}
                </div>
              )}
            </div>
            <h1 className={styles.printTitle}>{lecture.title || t('untitled')}</h1>
            <LectureEditor lectureId={lectureId} initialDoc={s.initialDoc as never} editable canUseAi={canUseAi} onReady={onReady} onChange={s.onDocChange} />
            {lecture.status === 'READY' && (
              <Link className={styles.findTutor} href="/teachers" onClick={() => sendSiteActivity('notes_find_tutor')}>
                Разобрать тему с репетитором →
              </Link>
            )}
          </div>
        </main>

        {/* ── Right: stats, export, text tools, notes (drawer tab «Инструменты» on small screens) ── */}
        <aside className={`${styles.right} ${drawerOpen && drawer === 'tools' ? styles.drawerShown : ''}`}>
          {drawerTabs}
          <section className={styles.panel}>
            <div className={styles.panelTitle}>{t('recording')}</div>
            <dl className={styles.stats}>
              <div><dt>{t('statDuration')}</dt><dd>{formatClock(elapsed)}</dd></div>
              <div><dt>{t('statChunks')}</dt><dd>{s.chunks.length}{s.chunks.some(c => c.isFinal) ? <small> · {t('statFinal', { n: s.chunks.filter(c => c.isFinal).length })}</small> : null}</dd></div>
              <div><dt>{t('statAudio')}</dt><dd>{lecture.keepAudio ? t('statAudioKept') : hasAudio ? t('statAudioTemp') : '—'}</dd></div>
              <div><dt>{t('statWords')}</dt><dd>{docStats?.words ?? 0}</dd></div>
              <div><dt>{t('statFormulas')}</dt><dd>{docStats?.formulas ?? 0}</dd></div>
              <div><dt>{t('statCost')}</dt><dd>{s.isAdmin ? t('costAdmin') : cost}{!s.isAdmin && !s.tariff?.billingEnabled ? <small>{t('costNotCharged')}</small> : null}</dd></div>
            </dl>
          </section>

          <section className={styles.panel}>
            <div className={styles.panelTitle}>{t('export')}</div>
            <div className={styles.exportGrid}>
              <button type="button" className={`${styles.exportBtn} ${styles.exportPrimary}`} disabled={!!exporting} onClick={() => exportDocx(true)}>
                <FolderInputIcon size={18} /> <span>{exporting === 'files' ? t('saving') : lecture.fileId ? t('updateInFiles') : t('saveToFiles')}</span>
              </button>
              <button type="button" className={styles.exportBtn} disabled={!!exporting} onClick={() => exportDocx(false)}><FileTextIcon size={18} /> <span>{exporting === 'word' ? t('saving') : 'Word'}</span></button>
              <button type="button" className={styles.exportBtn} onClick={printPdf}><PrinterIcon size={18} /> <span>PDF</span></button>
              <a className={`${styles.exportBtn} ${hasAudio ? '' : styles.exportDisabled}`} href={hasAudio ? `/api/lecture/${lectureId}/audio` : undefined} aria-disabled={!hasAudio} title={hasAudio ? undefined : t('noAudio')}>
                <DownloadIcon size={18} /> <span>{t('audio')}</span>
              </a>
            </div>
          </section>

          <section className={styles.panel}>
            <div className={styles.panelTitle}><Share2Icon size={14} /> {t('share')}</div>
            {guest ? <button className={styles.railBtn} onClick={openGate}>Сохранить конспект</button> : <ShareLinks lectureId={lectureId} viewToken={lecture.shareViewToken} editToken={lecture.shareEditToken} onChange={s.setShareToken} />}
          </section>

          <section className={styles.panel}>
            <div className={styles.panelTitle}>{t('textTools')}</div>
            <FormatPanel editor={editor} />
          </section>

          <section className={styles.panel}>
            <div className={styles.panelTitle}><NotebookPenIcon size={14} /> {t('notes')} <span className={styles.count}>{docStats?.notes.length ?? 0}</span></div>
            {docStats?.notes.length
              ? <ul className={styles.notes}>
                  {docStats.notes.map(n => (
                    <li key={n.id}>
                      <button type="button" onClick={() => { editor?.chain().focus().setTextSelection(n.pos).scrollIntoView().run() }}>
                        <span className={styles.noteQuote}>«{n.quote.slice(0, 60)}»</span>
                        <span className={styles.noteText}>{n.text}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              : <p className={styles.muted}>{t('notesEmpty')}</p>}
          </section>
        </aside>
      </div>

      {mergeFiles && editor && <PhotoMergeDialog lectureId={lectureId} editor={editor} files={mergeFiles} onClose={() => setMergeFiles(null)} />}
      {transcriptOpen && <TranscriptModal lectureId={lectureId} chunks={s.chunks} onClose={() => setTranscriptOpen(false)} />}
    </div>
  )
}

