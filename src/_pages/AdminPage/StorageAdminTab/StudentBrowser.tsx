import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import type { DriveLibraryResponse } from '@/shared/types/StudentDrive/studentDrive.types'
import type { LibraryFile } from '@/shared/types/TutorFiles/tutorFiles.types'
import { FileCard } from '@/widgets/Files/Cards/FileCard'
import { FolderCard } from '@/widgets/Files/Cards/FolderCard'
import { FilePreviewModal } from '@/widgets/Files/FilePreviewModal/FilePreviewModal'
import { asLibraryFile, asLibraryFolder } from '@/widgets/Files/StudentDrive/StudentDrive'
import { filesFetch, triggerDownload } from '@/widgets/Files/lib'
import styles from './StorageAdminTab.module.scss'

const content = (f: LibraryFile) => `/api/admin/student-files/files/${f.id}/content`
const download = (f: LibraryFile) => triggerDownload({ url: content(f), name: f.name })

export function StudentBrowser({ studentId }: { studentId: string }) {
  const t = useTranslations('admin')
  const [folder, go] = useState<string | null>(null)
  const [preview, show] = useState<LibraryFile | null>(null)
  const { data, isError } = useQuery({
    queryKey: ['admin', 'student-files', studentId, folder],
    queryFn: () => filesFetch<DriveLibraryResponse>(`/api/admin/student-files/library?studentId=${studentId}&folderId=${folder ?? ''}`),
    gcTime: 0,
  })
  return <section className={styles.card}>
    <div className={styles.cardHead}>
      <button className={styles.view} onClick={() => go(null)}>{t('tabStorage')}</button>
      {data?.breadcrumbs.map(b => <button key={b.id} className={styles.view} onClick={() => go(b.id)}>{b.name}</button>)}
    </div>
    {!data && <p>{t(isError ? 'driveError' : 'loading')}</p>}
    {data && !data.folders.length && !data.files.length && <p>{t('storageNoTutors')}</p>}
    <div className={styles.driveGrid}>
      {data?.folders.map(f => <FolderCard key={f.id} folder={asLibraryFolder(f)} onOpen={() => go(f.id)} />)}
      {data?.files.map(f => {
        const file = asLibraryFile(f, folder)
        return <FileCard key={f.id} file={file} onPreview={() => show(file)} onDownload={() => download(file)} />
      })}
    </div>
    {preview && <FilePreviewModal file={preview} contentUrl={content(preview)} onClose={() => show(null)} onDownload={() => download(preview)} />}
  </section>
}
