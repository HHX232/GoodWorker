import { after, NextRequest, NextResponse } from 'next/server'
import { requireOwnLecture } from '@/shared/lib/lecture/access'
import { saveLectureAudioFile } from '@/shared/lib/lecture/audioFile'
import { DriveError, driveErrorResponse } from '@/shared/lib/studentDrive/drive'
import { vipRequiredResponse } from '@/shared/lib/tutorFiles/access'
import { DOCX_MIME } from '@/shared/lib/lecture/saveToFiles'
import { buildLectureDocx, syncLectureFile } from '@/shared/lib/lecture/syncFiles'

export const runtime = 'nodejs'
export const maxDuration = 300

interface Params {
  params: Promise<{ id: string }>
}

/**
 * "Сохранять аудио" on → the recording goes next to the .docx as .m4a. Gluing a long
 * lecture takes a while, so it runs after the response; the client just says it's coming.
 */
function saveAudioAfter(lectureId: string, owner: { id: string; role: 'STUDENT' | 'TEACHER' }, folderId: string | null, docxName: string, keepAudio: boolean, lang: string): 'pending' | null {
  if (!keepAudio) return null
  after(async () => {
    try {
      await saveLectureAudioFile({ lectureId, owner, folderId, baseName: docxName.replace(/\.docx$/i, ''), lang })
    } catch (e) {
      console.error('[lecture export] audio file failed', lectureId, e)
    }
  })
  return 'pending'
}

// POST /api/lecture/[id]/export — {save?: boolean}. Builds the .docx from the
// last autosaved doc. save=false → download. save=true → into the owner's
// storage (student: own drive; tutor: own library), tagged with the lecture
// so opening it returns to the lecture editor; saving again overwrites that file.
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    const guard = await requireOwnLecture(id)
    if (guard.response) return guard.response
    const { lecture, user } = guard
    const body = await req.json().catch(() => ({}))

    if (body.save !== true) {
      const { name, bytes } = await buildLectureDocx(lecture)
      return new NextResponse(new Uint8Array(bytes), {
        headers: {
          'Content-Type': DOCX_MIME,
          'Content-Disposition': `attachment; filename="lecture.docx"; filename*=UTF-8''${encodeURIComponent(name)}`,
          'Cache-Control': 'private, no-store',
        },
      })
    }

    const file = await syncLectureFile(lecture, 'manual')
    if (!file) return vipRequiredResponse()
    const audio = saveAudioAfter(id, { id: user.id, role: user.role }, file.folderId, file.name, lecture.keepAudio, req.cookies.get('NEXT_LOCALE')?.value ?? 'ru')
    return NextResponse.json({ file: { id: file.fileId, name: file.name, folderId: file.folderId }, where: user.role === 'STUDENT' ? 'drive' : 'library', audio })
  } catch (e) {
    if (e instanceof DriveError) return driveErrorResponse(e)
    console.error('[POST /api/lecture/[id]/export]', e)
    return NextResponse.json({ error: 'EXPORT_FAILED' }, { status: 500 })
  }
}
