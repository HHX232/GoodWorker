import {Prisma, type HomeworkStatus} from '@prisma/client'
import {NextResponse} from 'next/server'
import {prisma} from '@/shared/prisma/prisma'
import {activeGrantWhere, getFilesSessionUser, hasStorageAccess} from '@/shared/lib/tutorFiles/access'
import {answerFolder} from '@/shared/lib/tutorFiles/homework'

type Entry = {
  id: string
  studentId: string
  homeworkId: string
  title: string
  dueAt: Date | null
  sendAt: Date | null
  teacherId: string
  teacherName: string
  grade: number | null
  status: HomeworkStatus
  lessonId: string | null
  pair: boolean
  recipients: number
}

export async function GET() {
  const user = await getFilesSessionUser()
  if (!user) return NextResponse.json({error: 'Unauthorized'}, {status: 401})
  const teacher = user.role === 'TEACHER'
  // Fetch only summary metadata, never the editor payloads or another pupil's answers.
  const scope = teacher
    ? Prisma.sql`h."teacherId" = ${user.id}`
    : Prisma.sql`a."studentId" = ${user.id} AND (h."sendAt" IS NULL OR h."sendAt" <= NOW())`
  const [rows, drafts, canStore] = await Promise.all([
    prisma.$queryRaw<Entry[]>`
      SELECT a.id, a."studentId", a."homeworkId", a.status, a.grade,
             h.title, h."dueAt", h."sendAt", h."teacherId", t.name AS "teacherName",
             h.content->>'lessonId' AS "lessonId", COALESCE(h.content->>'pair' = 'true', false) AS pair,
             (SELECT count(*)::int FROM "HomeworkAssignment" x WHERE x."homeworkId" = h.id) AS recipients
      FROM "HomeworkAssignment" a
      JOIN "Homework" h ON h.id = a."homeworkId"
      JOIN "Teacher" t ON t.id = h."teacherId"
      WHERE ${scope}
      ORDER BY a."createdAt" DESC`,
    teacher
      ? prisma.homework.findMany({
          where: {teacherId: user.id, assignments: {none: {}}},
          orderBy: {createdAt: 'desc'},
          select: {id: true, title: true}
        })
      : [],
    teacher && hasStorageAccess(user.id)
  ])
  const folders = rows.length
    ? await prisma.tutorFolder.findMany({
        where: {
          id: {in: rows.map((row) => answerFolder(row.id))},
          ...(teacher
            ? {teacherId: user.id}
            : {
                restrictedToStudentId: user.id,
                grants: {some: {studentId: user.id, ...activeGrantWhere()}}
              })
        },
        select: {
          id: true,
          restrictedToStudentId: true,
          files: {where: {uploadedByRole: 'STUDENT'}, select: {review: {select: {status: true}}}}
        }
      })
    : []
  const byId = new Map(folders.map((f) => [f.id, f]))
  const items = rows.map((row) => {
    const folder = byId.get(answerFolder(row.id))
    const own = folder?.restrictedToStudentId === row.studentId ? folder : null
    const uploads = own?.files ?? []
    const fileStatus = !uploads.length
      ? null
      : uploads.some((file) => !file.review)
        ? 'SUBMITTED'
        : uploads.some((file) => file.review?.status === 'REVISION')
          ? 'REVISION'
          : 'REVIEWED'
    return {...row, folderId: own?.id ?? null, fileStatus}
  })
  return NextResponse.json({items, drafts, canStore}, {headers: {'Cache-Control': 'private, no-store'}})
}
