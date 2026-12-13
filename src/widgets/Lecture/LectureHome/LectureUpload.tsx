'use client'

import { Wallet } from 'lucide-react'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { authLink } from '@/shared/lib/authReturn'
import { documentTypes } from '@/shared/lib/lecture/documentTypes'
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
  return new Blob([pcm.buffer], { type: 'application/octet-stream' })
}

export function LectureUpload({ signedIn, guestFileUsed }: { signedIn: boolean; guestFileUsed: boolean }) {
  const picker = useRef<HTMLInputElement>(null)
  const lock = useRef(false)
  const [used, setUsed] = useState(guestFileUsed)
  const [charge, setCharge] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{title: string; text: string} | null>(null)
  async function processFile(file?: File) {
    if (!file || lock.current || (!signedIn && used)) return
    lock.current = true
    setBusy(true); setError('')
    try {
      const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
      const ext = file.name.split('.').pop()?.toLowerCase()
      const doc = documentTypes.find(type => type.ext === ext)
      const document = pdf || !!doc
      if (!document && !file.type.startsWith('audio/') && !/\.(mp3|wav|m4a|ogg|webm|flac|aac)$/i.test(file.name)) throw Error('Выберите PDF, DOCX, TXT, MD, CSV, PPTX или аудиофайл.')
      if (file.size > (document ? 20 : 64) * 1024 * 1024) throw Error(document ? 'Выберите документ до 20 МБ.' : 'Выберите аудиофайл до 64 МБ.')
      const body = document ? file : await audioPreview(file).catch(() => { throw Error('Не удалось прочитать аудиофайл. Попробуйте MP3, WAV или M4A.') })
      const res = await fetch('/api/lecture/preview', { method:'POST', headers:{ 'Content-Type': pdf ? 'application/pdf' : doc?.mime ?? 'application/octet-stream' }, body })
      const data = await res.json()
      if (data.code === 'GUEST_LIMIT') setUsed(true)
      if (!res.ok) throw Error(data.message || data.error || 'Не удалось обработать файл.')
      if (!signedIn) setUsed(true)
      setCharge(signedIn ? data.chargedCents : null)
      setResult({ title:file.name, text:data.text })
    } catch (e) { setError(e instanceof Error ? e.message : 'Не удалось обработать файл.') }
    finally { lock.current = false; setBusy(false); if (picker.current) picker.current.value='' }
  }
  return <>
    <input hidden ref={picker} type="file" accept={['.pdf','audio/*','.m4a','.mp3','.wav',...documentTypes.map(type=>'.'+type.ext)].join(',')} onChange={e=>void processFile(e.target.files?.[0])}/>
    <button className={s.drop} disabled={busy || (!signedIn && used)} onClick={()=>picker.current?.click()} onDragOver={e=>e.preventDefault()} onDrop={e=>{ e.preventDefault(); void processFile(e.dataTransfer.files[0]) }}>
      <strong>{busy ? 'Готовим конспект…' : 'Загрузить файл'}</strong><small>PDF, DOCX, TXT, MD, CSV, PPTX или аудио</small>
    </button>
    <small className={s.uploadNote}>
      {signedIn ? <><Wallet size={15} aria-hidden />Оплата из кошелька после создания конспекта</> :
        'Первый конспект бесплатно. До 10 страниц PDF, 20 000 знаков текста или 10 минут аудио.'}
    </small>
    {!signedIn && used && <p><Link href={authLink('/login','/lecture')}>Войти</Link> или <Link href={authLink('/register','/lecture')}>зарегистрироваться</Link> для следующей загрузки.</p>}
    {charge !== null && <small>Списано: ${(charge / 100).toFixed(2)}</small>}
    {error && <p role="alert">{error}</p>}
    {result && <section aria-live="polite" className={s.result}><h2>{result.title}</h2><p>{result.text}</p><button onClick={()=>{
      const url = URL.createObjectURL(new Blob([result.text], {type:'text/plain;charset=utf-8'}))
      const a = document.createElement('a'); a.href=url; a.download=result.title+'.txt'; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000)
    }}>Скачать конспект</button></section>}
  </>
}
