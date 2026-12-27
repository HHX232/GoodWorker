'use client'

import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, NotebookText } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import type { JSONContent } from '@tiptap/core'
import styles from './StorageAdminTab.module.scss'

const Editor = dynamic(() => import('@/widgets/Lecture/editor/LectureEditor').then(m => m.LectureEditor), { ssr: false })

type Owner = { id: string; role: 'STUDENT' | 'TEACHER' }
type Note = { id: string; title: string; updatedAt: string; name: string; email: string; ownerRole: Owner['role']; total: number }

async function read<T>(params: URLSearchParams): Promise<T> {
  const res = await fetch('/api/admin/notes?' + params, { cache: 'no-store' })
  if (!res.ok) throw new Error(String(res.status))
  return res.json()
}

function DocumentView({ id }: { id: string }) {
  const t = useTranslations('admin')
  const { data, isError } = useQuery({
    queryKey: ['admin', 'note', id],
    queryFn: () => read<{ docJson: JSONContent | null }>(new URLSearchParams({ id })),
    gcTime: 0,
  })
  if (!data) return <p>{t(isError ? 'driveError' : 'loading')}</p>
  if (!data.docJson?.content?.length) return <p>{t('noteEmpty')}</p>
  return <Editor lectureId={`admin/${id}`} initialDoc={data.docJson} editable={false} canUseAi={false} onReady={() => {}} onChange={() => {}} />
}

export function NotesTab({ owner }: { owner?: Owner }) {
  const t = useTranslations('admin')
  const locale = useLocale()
  const [query, setQuery] = useState('')
  const [q, setQ] = useState('')
  const [offset, setOffset] = useState(0)
  const [selected, setSelected] = useState<Note | null>(null)
  useEffect(() => {
    const timer = setTimeout(() => { setQ(query.trim()); setOffset(0) }, 250)
    return () => clearTimeout(timer)
  }, [query])
  const { data, isError } = useQuery({
    queryKey: ['admin', 'notes', owner?.role, owner?.id, q, offset],
    queryFn: () => read<Note[]>(new URLSearchParams({ q, offset: String(offset), ...(owner && { owner: owner.id, role: owner.role }) })),
    gcTime: 0,
  })
  const total = data?.[0]?.total ?? 0
  if (selected) return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <button className={styles.view} onClick={() => setSelected(null)}><ChevronLeft size={16} />{t('tabNotes')}</button>
        <h2 className={styles.cardTitle}>{selected.title || t('untitledNote')}</h2>
        <span className={styles.mode}>{selected.name}</span>
      </div>
      <DocumentView id={selected.id} />
    </section>
  )
  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <strong className={styles.cardTitle}>{t('tabNotes')} · {total}</strong>
        <input type="search" className={styles.filter} placeholder={t('notesSearch')} aria-label={t('notesSearch')} value={query} onChange={e => setQuery(e.target.value)} />
      </div>
      {!data?.length && <p className={styles.empty}>{t(isError ? 'driveError' : data ? 'storageNoTutors' : 'loading')}</p>}
      {data?.map(note => (
        <button className={styles.noteRow} key={note.id} onClick={() => setSelected(note)}>
          <NotebookText size={20} />
          <span><strong>{note.title || t('untitledNote')}</strong><small>{note.name} · {note.email} · {t(note.ownerRole === 'STUDENT' ? 'driveStudent' : 'driveTeacher')}</small></span>
          <time>{new Date(note.updatedAt).toLocaleDateString(locale)}</time><ChevronRight size={16} />
        </button>
      ))}
      {(offset > 0 || total > 30) && <div className={styles.actions}>
        <button className={styles.view} aria-label={t('notesPrev')} disabled={!offset} onClick={() => setOffset(offset - 30)}><ChevronLeft size={16} /></button>
        {Math.floor(offset / 30) + 1} / {Math.ceil(total / 30)}
        <button className={styles.view} aria-label={t('notesNext')} disabled={offset + 30 >= total} onClick={() => setOffset(offset + 30)}><ChevronRight size={16} /></button>
      </div>}
    </section>
  )
}
