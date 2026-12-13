'use client'

import { useEffect, useState } from 'react'
import { claimRequested, importDraft, readDraft } from '../Draft/storage'
import dynamic from 'next/dynamic'

// TipTap + mathlive + the recorder are browser-only — never server-rendered.
const LectureWorkspace = dynamic(() => import('./LectureWorkspace').then(m => m.LectureWorkspace), { ssr: false })

export function LectureWorkspaceLoader({ lectureId, signedIn }: { lectureId: string; signedIn:boolean }) {
  const [mode,setMode]=useState<'loading'|'guest'|'account'|'retry'>('loading')
  const [attempt,setAttempt]=useState(0)
  useEffect(()=>{
    let active=true
    async function open() {
      const draft=readDraft(lectureId)
      if (draft && signedIn && claimRequested(lectureId)) await importDraft(lectureId)
      if(active)setMode(signedIn && (!draft || !readDraft(lectureId)) ? 'account':'guest')
    }
    open().catch(()=>{if(active)setMode('retry')})
    return ()=>{active=false}
  },[lectureId,signedIn,attempt])
  if(mode==='retry')return <p role="alert">Конспект сохранён в этом браузере. <button onClick={()=>setAttempt(n=>n+1)}>Повторить сохранение</button></p>
  if(mode==='loading')return <p role="status">Открываем конспект…</p>
  return <LectureWorkspace lectureId={lectureId} guest={mode==='guest'} signedIn={signedIn} />
}
