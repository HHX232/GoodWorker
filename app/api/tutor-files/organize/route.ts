import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/shared/prisma/prisma'
import { getFilesSessionUser, hasStorageAccess, vipRequiredResponse } from '@/shared/lib/tutorFiles/access'
import { MAX_FOLDER_DEPTH } from '@/shared/lib/tutorFiles/constants'

const id = (v: unknown): v is string => typeof v === 'string' && !!v.trim()
const ids = (v: unknown): v is string[] => Array.isArray(v) && v.every(id) && new Set(v).size === v.length
class Invalid extends Error {}

export async function POST(req: NextRequest) {
  try {
    const user = await getFilesSessionUser()
    if (user?.role !== 'TEACHER') return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const teacherId = user.id
    if (!await hasStorageAccess(teacherId)) return vipRequiredResponse()
    const { action, source, target, folderIds, fileIds, name } = await req.json().catch(() => null) ?? {}
    if (!ids(folderIds) || !ids(fileIds) || !(folderIds.length + fileIds.length)
      || !(source === null || id(source)) || !['group', 'merge', 'move'].includes(action)
      || (action === 'group' && (!id(name) || name.length > 200))
      || (action === 'move' && (source === target || !(target === null || id(target))))
      || (action === 'merge' && (fileIds.length || folderIds.length < 2 || !folderIds.includes(target)))) {
      throw new Invalid('INVALID')
    }

    await prisma.$transaction(async tx => {
      // Serialize hierarchy changes per library. Lock before reading paths or moving children.
      await tx.$queryRaw`SELECT id FROM "TutorFolder" WHERE "teacherId" = ${teacherId} ORDER BY id FOR UPDATE`
      const folders = await tx.tutorFolder.findMany({
        where: { teacherId },
        select: { id: true, parentId: true, ancestorIds: true, restrictedToStudentId: true, allowStudentUpload: true, submissionDeadline: true },
      })
      const byId = new Map(folders.map(f => [f.id, f]))
      const path = (key: string | null) => {
        if (key === null) return []
        const f = byId.get(key)
        if (!f || f.restrictedToStudentId || f.ancestorIds.some(a => byId.get(a)?.restrictedToStudentId)) throw new Invalid('INVALID')
        return [...f.ancestorIds, key]
      }
      const parentPath = path(source)
      const roots = new Set(folderIds)
      for (const key of roots) {
        const f = byId.get(key)
        if (!f || f.parentId !== source || f.restrictedToStudentId) throw new Invalid('INVALID')
      }

      let destination: string | null = target
      if (action === 'group') {
        if (parentPath.length >= MAX_FOLDER_DEPTH) throw new Invalid('MAX_DEPTH')
        const created = await tx.tutorFolder.create({ data: { teacherId, parentId: source, name: name.trim(), ancestorIds: parentPath } })
        destination = created.id
        byId.set(created.id, created)
      }
      if (action === 'merge') roots.delete(target)
      const nextPath = path(destination)
      if (nextPath.some(key => roots.has(key))) throw new Invalid('INVALID')

      if (action === 'merge') {
        // Never cascade away access settings, public links or a homework inbox.
        const where = { folderId: { in: [...roots] } }
        if ([...roots].some(key => {
          const f = byId.get(key)!
          return f.allowStudentUpload || f.submissionDeadline
        }) || folders.some(f => f.parentId && roots.has(f.parentId) && f.restrictedToStudentId)
          || await tx.tutorFolderGrant.count({ where }) || await tx.tutorFolderLink.count({ where })) throw new Invalid('PROTECTED')
        await tx.tutorFile.updateMany({ where: { ...where, teacherId }, data: { folderId: destination } })
      } else if (fileIds.length) {
        const moved = await tx.tutorFile.updateMany({
          where: { teacherId, id: { in: fileIds }, folderId: source, isBook: false, uploadedByRole: { not: 'STUDENT' } },
          data: { folderId: destination },
        })
        if (moved.count !== fileIds.length) throw new Invalid('INVALID')
      }

      // Personal grants in homework folders follow the inherited class roster.
      // Moving across grant boundaries would leave stale submissions or missing inboxes.
      const changed = [...parentPath, ...nextPath].filter(key => !parentPath.includes(key) || !nextPath.includes(key))
      let homework = false
      for (const f of folders) {
        const root = roots.has(f.id)
        if (root && action === 'merge') continue
        if (!root && !roots.has(f.ancestorIds[parentPath.length])) continue
        if (f.allowStudentUpload || f.restrictedToStudentId) homework = true
        const direct = root || (action === 'merge' && f.parentId !== null && roots.has(f.parentId))
        const ancestorIds = [...nextPath, ...f.ancestorIds.slice(parentPath.length + Number(action === 'merge'))]
        if (ancestorIds.length >= MAX_FOLDER_DEPTH || (f.allowStudentUpload && ancestorIds.length + 1 >= MAX_FOLDER_DEPTH)) throw new Invalid('MAX_DEPTH')
        await tx.tutorFolder.update({ where: { id: f.id }, data: { ancestorIds, ...(direct && { parentId: destination }) } })
      }
      if (homework && changed.length && await tx.tutorFolderGrant.count({ where: { folderId: { in: changed } } })) {
        throw new Invalid('HOMEWORK')
      }
      if (action === 'merge') {
        const deleted = await tx.tutorFolder.deleteMany({
          where: { teacherId, id: { in: [...roots] }, files: { none: {} }, children: { none: {} } },
        })
        if (deleted.count !== roots.size) throw new Invalid('INVALID')
      }
    })
    return NextResponse.json({ ok: true })
  } catch (e) {
    if (e instanceof Invalid) return NextResponse.json({ error: e.message }, { status: 400 })
    console.error('[tutor-files/organize]', e)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
