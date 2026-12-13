import { Check, FolderInput, FolderPlus, Merge, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useLayoutEffect, useRef, useState, type DragEvent, type PointerEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { MAX_FOLDER_DEPTH } from '@/shared/lib/tutorFiles/constants'
import type { LibraryResponse } from '@/shared/types/TutorFiles/tutorFiles.types'
import { FilesModal } from '../FilesModal/FilesModal'
import { filesFetch, FilesApiError, jsonInit } from '../lib'
import ui from '../ui.module.scss'
import s from './Selection.module.scss'

type Action = 'move' | 'merge' | 'group'
const mime = 'application/x-goodworker-library'

export function useSelection(data: LibraryResponse | undefined, enabled: boolean, refresh: () => void) {
  const t = useTranslations('files')
  const source = data?.folder?.id ?? null
  const groups = enabled && !data?.folder?.restrictedToStudentId ? data?.groups ?? [] : []
  const folders = groups.flatMap(g => g.folders.filter(f => !f.restrictedToStudentId))
  const files = groups.flatMap(g => g.files.filter(f => f.uploadedByRole !== 'STUDENT'))
  const items = [...folders, ...files]
  const [awaitingPick, setAwaitingPick] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [action, setAction] = useState<Action | null>(null)
  const [target, setTarget] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [drag, setDrag] = useState<string[]>([])
  const [over, setOver] = useState<string | null>(null)
  const anchor = useRef('')
  const ghost = useRef<HTMLDivElement>(null)
  const byId = new Map(items.map(item => [item.id, item]))
  const pickedIds = new Set(picked)
  const selected = items.filter(i => pickedIds.has(i.id))
  const count = selected.length
  const selecting = awaitingPick || count > 0
  const folderIds = folders.filter(f => pickedIds.has(f.id)).map(f => f.id)
  const fileIds = files.filter(f => pickedIds.has(f.id)).map(f => f.id)
  const tree = new Map(data?.tree.map(n => [n.id, n]))
  const options = [{ id: '', name: t('rootCrumb') }, ...tree.values()]
  function destination(key: string, ids: string[]) {
    if (key === (source ?? '')) return false
    let node = tree.get(key)
    if (key && !node) return false
    while (node) {
      if (ids.includes(node.id) || node.restrictedToStudentId) return false
      node = tree.get(node.parentId ?? '')
    }
    return true
  }
  function label(key: string) {
    if (!key) return t('rootCrumb')
    const names = []
    let node = tree.get(key)
    while (node) {
      names.unshift(node.name)
      node = tree.get(node.parentId ?? '')
    }
    return names.join(' / ')
  }
  function clear() {
    setAwaitingPick(false)
    setPicked([])
    anchor.current = ''
    setAction(null)
    setDrag([])
    setOver(null)
  }
  useEffect(clear, [source, enabled])
  useEffect(() => {
    if (!items.length || action) return
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"]') || (e.target as Element)?.closest?.('input,textarea,[contenteditable]')) return
      if (selecting && e.key === 'Escape') clear()
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyA') {
        e.preventDefault()
        setPicked(items.map(i => i.id))
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  function toggle(id: string, shift: boolean) {
    setAwaitingPick(false)
    const start = items.findIndex(i => i.id === anchor.current)
    const end = items.findIndex(i => i.id === id)
    if (shift && start >= 0) {
      setPicked(items.slice(Math.min(start, end), Math.max(start, end) + 1).map(i => i.id))
    } else {
      anchor.current = id
      setPicked(prev => prev.includes(id) ? prev.filter(k => k !== id) : [...prev, id])
    }
  }
  function open(mode: Action, key = '') {
    setAction(mode)
    setTarget(key)
    setName('')
    setError('')
  }
  // Measure only after a successful operation. Animate the reflow when the query refreshes.
  const content = useRef<HTMLDivElement>(null)
  const before = useRef<{ positions: Map<string, DOMRect>; destination: string; source: string | null } | null>(null)
  useLayoutEffect(() => {
    const snapshot = before.current
    if (!snapshot || !content.current) return
    before.current = null
    if (source !== snapshot.source || !enabled || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    content.current.querySelectorAll<HTMLElement>('[data-select-id]').forEach(card => {
      const key = card.dataset.selectId!
      const old = snapshot.positions.get(key)
      const now = card.getBoundingClientRect()
      const frames = !old
        ? [{ opacity: 0, transform: 'translateY(12px) scale(.93)' }, { opacity: 1, transform: 'none' }]
        : key === snapshot.destination
          ? [{ transform: 'scale(1)' }, { transform: 'scale(1.05)' }, { transform: 'scale(1)' }]
          : [{ transform: `translate(${old.x - now.x}px, ${old.y - now.y}px)` }, { transform: 'none' }]
      card.animate?.(frames, { duration: 360, easing: 'cubic-bezier(.2,.8,.2,1)' })
    })
  }, [data, enabled, source])

  async function submit() {
    if (busy || !action || !count) return
    setBusy(true)
    try {
      await filesFetch('/api/tutor-files/organize', jsonInit('POST', { action, source, target: target || null, folderIds, fileIds, name }))
      const positions = new Map<string, DOMRect>()
      content.current?.querySelectorAll<HTMLElement>('[data-select-id]').forEach(card => {
        positions.set(card.dataset.selectId!, card.getBoundingClientRect())
      })
      before.current = { positions, destination: target, source }
      clear()
      refresh()
      toast.success(t('organized', { count }))
    } catch (e) {
      const code = e instanceof FilesApiError ? e.code : ''
      if (code === 'MAX_DEPTH') setError(t('errMaxDepth', { max: MAX_FOLDER_DEPTH }))
      else if (code === 'PROTECTED') setError(t('protectedMerge'))
      else if (code === 'HOMEWORK') setError(t('homeworkMove'))
      else setError(t('errGeneric'))
    } finally {
      setBusy(false)
    }
  }
  function dropKey(e: DragEvent) {
    const key = (e.target as Element).closest<HTMLElement>('[data-library-drop]')?.dataset.libraryDrop
    return key !== undefined && destination(key, drag) ? key : null
  }
  const start = useRef<{ x: number; y: number; base: string[] } | null>(null)
  const [box, setBox] = useState<React.CSSProperties>()
  function finishRange() {
    start.current = null
    setBox(undefined)
  }
  const range = {
    ref: content,
    onPointerDown(e: PointerEvent) {
      if (!items.length || e.pointerType !== 'mouse' || e.button !== 0 || action) return
      if ((e.target as Element).closest('button,a,input,video,[draggable],nav,[tabindex]')) return
      const { left, top } = e.currentTarget.getBoundingClientRect()
      start.current = { x: e.clientX - left, y: e.clientY - top, base: e.ctrlKey || e.metaKey ? picked : [] }
      e.currentTarget.setPointerCapture(e.pointerId)
      e.preventDefault()
      setPicked(start.current.base)
      anchor.current = ''
    },
    onPointerMove(e: PointerEvent) {
      if (!start.current) return
      const origin = e.currentTarget.getBoundingClientRect()
      const x = Math.max(0, Math.min(origin.width, e.clientX - origin.left))
      const y = Math.max(0, Math.min(origin.height, e.clientY - origin.top))
      const left = Math.min(start.current.x, x)
      const top = Math.min(start.current.y, y)
      const right = Math.max(start.current.x, x)
      const bottom = Math.max(start.current.y, y)
      setBox({ left, top, width: right - left, height: bottom - top })
      const ids = new Set(start.current.base)
      e.currentTarget.querySelectorAll<HTMLElement>('[data-select-id]').forEach(card => {
        const rect = card.getBoundingClientRect()
        if (rect.left < origin.left + right && rect.right > origin.left + left &&
            rect.top < origin.top + bottom && rect.bottom > origin.top + top) ids.add(card.dataset.selectId!)
      })
      setPicked([...ids])
    },
    onLostPointerCapture: finishRange,
    onPointerUp: finishRange,
    onPointerCancel: finishRange,
  }
  const events = {
    onDragOver(e: DragEvent) {
      if (!drag.length) return
      const key = dropKey(e)
      setOver(key)
      e.preventDefault()
      e.dataTransfer.dropEffect = key === null ? 'none' : 'move'
    },
    onDragLeave(e: DragEvent) {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null)
    },
    onDrop(e: DragEvent) {
      if (!drag.length) return
      e.preventDefault()
      const key = dropKey(e)
      if (key !== null) open('move', key)
      setDrag([])
      setOver(null)
    },
  }
  function wrap(id: string, child: ReactNode) {
    const item = byId.get(id)
    if (!item) return child
    const active = pickedIds.has(id)
    return (
      <div key={id} className={s.item} data-select-id={id} data-picked={active} data-dragging={drag.includes(id)}
        data-library-drop={'parentId' in item ? id : undefined} data-over={over === id}
        draggable={!busy}
        onDragStart={e => {
          const ids = active ? selected.map(i => i.id) : [id]
          e.dataTransfer.effectAllowed = 'move'
          e.dataTransfer.setData(mime, id)
          if (ghost.current) {
            ghost.current.textContent = ids.length > 1 ? t('picked', { count: ids.length }) : item.name
            e.dataTransfer.setDragImage(ghost.current, 18, 18)
          }
          setPicked(ids)
          setDrag(ids)
        }}
        onDragEnd={() => { setDrag([]); setOver(null) }}
        onClickCapture={e => {
          if (!(e.target as Element).closest('[data-library-hit]')) return
          if (selecting || e.metaKey || e.ctrlKey || e.shiftKey) {
            e.stopPropagation()
            toggle(id, e.shiftKey)
          }
        }}>
        {child}
        <button type="button" className={s.tick} data-visible={selecting} aria-pressed={active}
          aria-label={t('pickItem', { name: item.name })} onClick={e => toggle(id, e.shiftKey)}>
          <Check size={16} strokeWidth={3} />
        </button>
      </div>
    )
  }
  const choices = action === 'merge' ? selected : action !== 'move' ? [] : options.filter(o => destination(o.id, picked))
  const titles = { move: t('moveItems'), group: t('groupItems'), merge: t('mergeFolders') }
  const valid = action === 'group' ? !!name.trim() : choices.some(o => o.id === target)
  const close = () => { if (!busy) setAction(null) }
  const controls = enabled && <>
    <div ref={ghost} className={s.ghost} aria-hidden />
    {count > 0 && <div className={s.bar} role="group" aria-label={t('actions')}>
      <strong aria-live="polite">{t('picked', { count })}</strong>
      {count < items.length && <button onClick={() => setPicked(items.map(i => i.id))}>{t('pickAll')}</button>}
      <button onClick={() => open('move', options.find(o => destination(o.id, picked))?.id)}><FolderInput size={16} />{titles.move}</button>
      <button onClick={() => open('group')}><FolderPlus size={16} />{titles.group}</button>
      {folderIds.length > 1 && !fileIds.length && <button onClick={() => open('merge', folderIds[0])}><Merge size={16} />{titles.merge}</button>}
      <button type="button" className={s.cancel} onClick={clear}><X size={16} aria-hidden />{t('cancel')}</button>
    </div>}
    {action && count > 0 && <FilesModal title={titles[action]} closeLabel={t('close')} onClose={close}
      footer={<>
        <button className={ui.btn} disabled={busy} onClick={close}>{t('cancel')}</button>
        <button className={`${ui.btn} ${ui.primary}`} disabled={busy || !valid} onClick={submit}>{busy ? '…' : titles[action]}</button>
      </>}>
      <div className={s.dialog}>
        {action === 'group'
          ? <input autoFocus className={ui.input} maxLength={200} placeholder={t('newFolder')} aria-label={t('newFolder')}
              value={name} onChange={e => setName(e.target.value)} onKeyDown={e => { if (valid && e.key === 'Enter') submit() }} />
          : <label>{action === 'merge' ? t('keepFolder') : t('moveTo')}
              <select className={ui.input} value={target} onChange={e => { setTarget(e.target.value); setError('') }}>
                {choices.map(o => <option key={o.id} value={o.id}>{action === 'merge' ? o.name : label(o.id)}</option>)}
              </select>
            </label>}
        {action === 'move' && !choices.length && <p>{t('noTarget')}</p>}
        {action === 'merge' && <p>{t('mergeNote')}</p>}
        <ul>{selected.filter(i => action !== 'merge' || i.id !== target).map(i => <li key={i.id}>{i.name}</li>)}</ul>
        {action !== 'group' && <p>{t('accessNote')}</p>}
        {error && <p role="alert" className={ui.error}>{error}</p>}
      </div>
    </FilesModal>}
  </>
  const touchSelect = items.length > 0 && !count && (
    <button type="button" className={`${ui.btn} ${s.touchSelect}`} onClick={awaitingPick ? clear : () => setAwaitingPick(true)}>
      {awaitingPick ? t('cancel') : t('startSelection')}
    </button>
  )
  return { wrap, controls, touchSelect, events, over, range, marquee: box && <div className={s.box} style={box} /> }
}
