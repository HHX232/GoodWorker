'use client'

import { sendSiteActivity } from '@/shared/lib/sendSiteActivity'
import { reachGoal } from '@/shared/lib/analytics'

import {useEffect, useRef, useState} from 'react'
import Link from 'next/link'
import Select from '@mui/material/Select'
import MenuItem from '@mui/material/MenuItem'
import {Check, ChevronDown, FileUp, Lightbulb, AlignLeft, ArrowRight} from 'lucide-react'
import {latestDraft, requestClaim, writeDraft} from '../Draft/storage'
import {useRouter} from 'next/navigation'
import {authLink} from '@/shared/lib/authReturn'
import {documentTypes} from '@/shared/lib/lecture/documentTypes'
import s from './LectureHome.module.scss'

// Downmix and resample before uploading. The server independently bounds the PCM payload.
async function audioPreview(file: File) {
  const decoder = new OfflineAudioContext(1, 1, 16000)
  const audio = await decoder.decodeAudioData(await file.arrayBuffer())
  const frames = Math.min(audio.length, 600 * 16000)
  const mix = new OfflineAudioContext(1, frames, 16000)
  const source = mix.createBufferSource()
  source.buffer = audio
  source.connect(mix.destination)
  source.start()
  const samples = (await mix.startRendering()).getChannelData(0)
  const pcm = new Int16Array(samples.length)
  for (let i = 0; i < samples.length; i++) pcm[i] = Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767)
  return new Blob([pcm.buffer], {type: 'application/octet-stream'})
}

export function useLectureUpload(signedIn: boolean, guestFileUsed = false) {
  useEffect(() => {
    try {
      latestDraft() // Clean up expired drafts on return.
    } catch {}
  }, [])
  const picker = useRef<HTMLInputElement>(null)
  const lock = useRef(false)
  const [used, setUsed] = useState(guestFileUsed)
  const router = useRouter()
  const [compression, setCompression] = useState('medium')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function processFiles(selection: FileList | File[] | null, kind: 'files' | 'topic' | 'text' = 'files') {
    if (!selection?.length) return
    const file = selection[0]
    if (!file || lock.current || (!signedIn && used)) return
    if (kind === 'files') sendSiteActivity('notes_selected')
    lock.current = true
    setBusy(true)
    setError('')
    let limited = false
    try {
      const files = Array.from(selection)
      let body: BodyInit
      const headers = new Headers({'X-Lecture-Compression': compression})
      const photo = files.length === 1 && ['image/jpeg','image/png','image/webp'].includes(file.type)
      if (kind === 'topic') {
        body = file
        headers.set('Content-Type','text/plain')
        headers.set('X-Lecture-Input','topic')
      } else if (photo) {
        if (file.size > 15 * 1024 * 1024) throw Error('Выберите фотографию до 15 МБ.')
        headers.set('Content-Type',file.type)
        body = file
      } else if (files.length > 1) {
        if (files.length > 10 || files.reduce((total, f) => total + f.size, 0) > 20 * 1024 * 1024)
          throw Error('Выберите до 10 документов общим размером до 20 МБ.')
        const form = new FormData()
        for (const item of files) {
          if (!/\.(pdf|docx|txt|md|csv|pptx)$/i.test(item.name))
            throw Error('Фото и аудио загружаются по одному, отдельно от документов.')
          form.append('files', item)
        }
        body = form
      } else {
        const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
        const ext = file.name.split('.').pop()?.toLowerCase()
        const doc = documentTypes.find((type) => type.ext === ext)
        const document = pdf || !!doc
        if (!document && !file.type.startsWith('audio/') && !/\.(mp3|wav|m4a|ogg|webm|flac|aac)$/i.test(file.name))
          throw Error('Выберите PDF, DOCX, TXT, MD, CSV, PPTX или аудиофайл.')
        if (file.size > (document ? 20 : 64) * 1024 * 1024)
          throw Error(document ? 'Выберите документ до 20 МБ.' : 'Выберите аудиофайл до 64 МБ.')
        body = document
          ? file
          : await audioPreview(file).catch(() => {
              throw Error('Не удалось прочитать аудиофайл. Попробуйте MP3, WAV или M4A.')
            })
        headers.set('Content-Type', pdf ? 'application/pdf' : (doc?.mime ?? 'application/octet-stream'))
      }
      // Both guest editing and account import need a writable draft before processing.
      const id = crypto.randomUUID()
      const probe = 'gw:lecture-check:' + id
      try {
        localStorage.setItem(probe, '1')
        localStorage.removeItem(probe)
      } catch {
        throw Error('Разрешите хранение данных сайта или освободите место в браузере для черновика.')
      }
      const source = kind !== 'files' ? kind : photo ? 'photo' : headers.get('Content-Type') === 'application/octet-stream' ? 'audio' : 'upload'
      sendSiteActivity('notes_' + source)
      const res = await fetch('/api/lecture/preview', {method: 'POST', headers, body})
      const data = await res.json().catch(() => null)
      if (!data) throw Error('Сервис конспектов временно недоступен. Попробуйте позже.')
      if (data.code === 'GUEST_LIMIT') { limited = true; setUsed(true) }
      if (!res.ok) throw Error(data.message || data.error || 'Не удалось обработать файл.')
      if (data.doc?.type !== 'doc' || !Array.isArray(data.doc.content)) throw Error('Не удалось открыть документ. Обновите страницу.')
      writeDraft(id, {
        title: kind === 'topic' ? (await file.text()).slice(0, 200) : '',
        doc: data.doc,
        chargedCents: data.chargedCents
      })
      if (signedIn) requestClaim(id)
      else setUsed(true)
      sendSiteActivity(kind === 'topic' ? 'notes_topic_ready' : kind === 'text' ? 'notes_text_ready' : photo ? 'notes_photo_ready' : 'notes_created')
      reachGoal('gw_notes_created')
      router.push('/lecture/' + id)
    } catch (e) {
      sendSiteActivity(limited ? 'notes_limit' : 'notes_error')
      lock.current = false
      setBusy(false)
      if (picker.current) picker.current.value = ''
      setError(e instanceof Error ? e.message : 'Не удалось обработать файл.')
    }
  }
  const disabled = busy || (!signedIn && used)
  const openPicker = () => {
    sendSiteActivity('notes_picker')
    picker.current?.click()
  }
  return {picker, used, busy, error, setError, compression, setCompression, processFiles, disabled, openPicker}
}

const detailLabels = {strong: 'Краткий', medium: 'С основными идеями', none: 'Подробный'}

export function LectureUpload({signedIn, upload, starting}: {starting: boolean; signedIn: boolean; upload: ReturnType<typeof useLectureUpload>}) {
  const {picker, used, busy, error, compression, setCompression, processFiles, openPicker} = upload
  const disabled = upload.disabled || starting
  const [mode, setMode] = useState<'files' | 'topic' | 'text'>('files')
  const [drafts, setDrafts] = useState({topic: '', text: ''})
  const value = mode === 'files' ? '' : drafts[mode]
  const max = mode === 'topic' ? 300 : signedIn ? 90000 : 20000
  return (
    <>
      {signedIn && (
        <Select
          className={s.detailLevel}
          inputProps={{'aria-label': 'Подробность конспекта'}}
          renderValue={(value) => detailLabels[value as keyof typeof detailLabels]}
          fullWidth
          value={compression}
          disabled={busy}
          onChange={(event) => setCompression(event.target.value)}
          IconComponent={ChevronDown}
          MenuProps={{slotProps: {paper: {className: s.detailMenu}}}}
        >
          {Object.entries(detailLabels).map(([value, label]) => (
            <MenuItem key={value} value={value}>
              {label}
              {compression === value && <Check size={18} aria-hidden />}
            </MenuItem>
          ))}
        </Select>
      )}
      <input
        multiple
        hidden
        ref={picker}
        type='file'
        accept={['image/jpeg','image/png','image/webp','.pdf', 'audio/*', '.m4a', '.mp3', '.wav', ...documentTypes.map((type) => '.' + type.ext)].join(',')}
        onChange={(e) => void processFiles(e.target.files)}
      />
      <div className={s.sources} role="group" aria-label="Источник конспекта">
        {([['files', FileUp, 'Файл'], ['topic', Lightbulb, 'Тема'], ['text', AlignLeft, 'Текст']] as const).map(([id, Icon, label]) => (
          <button type="button" key={id} disabled={busy} aria-pressed={mode === id}
            onClick={() => { setMode(id); upload.setError('') }}>
            <Icon size={17} aria-hidden />{label}
          </button>
        ))}
      </div>
      {mode === 'files' ? (
      <button
        className={s.drop}
        disabled={disabled}
        onClick={openPicker}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          if (!disabled) void processFiles(e.dataTransfer.files)
        }}
      >
        <strong>{busy ? 'Готовим конспект…' : 'Загрузить файлы'}</strong>
        <small>До 10 документов (PDF, DOCX, TXT, MD, CSV, PPTX) или одно фото / аудио</small>
      </button>
      ) : (
        <form className={s.compose} onSubmit={event => {
          event.preventDefault()
          if (disabled || value.trim().length < 2 || value.length > max) return
          void processFiles([new File([value.trim()], 'material.txt', {type: 'text/plain'})], mode)
        }}>
          <label htmlFor="lecture-material">{mode === 'topic' ? 'Тема конспекта' : 'Исходный текст'}</label>
          <textarea key={mode} id="lecture-material" rows={mode === 'topic' ? 2 : 5}
            data-clarity-mask="true" className="ym-disable-keys" disabled={disabled}
            placeholder={mode === 'topic' ? 'Например, фотосинтез, 6 класс' : 'Вставьте текст лекции или статьи'}
            value={value} onChange={e => setDrafts({...drafts, [mode]: e.target.value})} />
          <small role={value.length > max ? 'alert' : undefined}>{value.length} / {max}</small>
          <button disabled={disabled || value.trim().length < 2 || value.length > max}>
            {busy ? 'Готовим конспект…' : 'Создать конспект'} <ArrowRight size={18} />
          </button>
        </form>
      )}
      {!signedIn && used && !busy && (
        <p>
          <Link href={authLink('/login', '/lecture')}>Войти</Link> или{' '}
          <Link href={authLink('/register', '/lecture')}>зарегистрироваться</Link> для следующего конспекта.
        </p>
      )}
      {error && <p role='alert'>{error}</p>}
    </>
  )
}
