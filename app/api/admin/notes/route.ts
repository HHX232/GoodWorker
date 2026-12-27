import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/shared/lib/tutorFiles/adminGuard'
import { prisma } from '@/shared/prisma/prisma'
import { listedTeacher } from '@/shared/lib/listedTeacher'

export async function GET(req: NextRequest) {
  const denied = await requireAdmin()
  if (denied) return denied
  const params = req.nextUrl.searchParams
  const id = params.get('id')
  const headers = { 'Cache-Control': 'private, no-store' }
  if (id) {
    const note = await prisma.lectureNote.findUnique({ where: { id }, select: { docJson: true } })
    return NextResponse.json(note, { headers, status: note ? 200 : 404 })
  }
  const query = params.get('q')?.trim() || ''
  const owner = params.get('owner')
  const role = params.get('role')
  const offset = Math.max(0, Number(params.get('offset')) | 0)
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT n.id, n.title, n."updatedAt", n."ownerRole"::text AS "ownerRole", coalesce(t.name,s.name) AS name,
           coalesce(t.email,s.email) AS email, count(*) OVER()::int AS total
    FROM "LectureNote" n
    LEFT JOIN "Teacher" t ON n."ownerRole"='TEACHER' AND n."ownerId"=t.id
    LEFT JOIN "Student" s ON n."ownerRole"='STUDENT' AND n."ownerId"=s.id
    WHERE (s.id IS NOT NULL OR lower(t.email) <> ${listedTeacher.email.not})
      AND (${owner}::text IS NULL OR (n."ownerId"=${owner} AND n."ownerRole"::text=${role}))
      AND strpos(lower(concat_ws(' ', n.title,t.name,t.email,s.name,s.email)), lower(${query})) > 0
    ORDER BY n."updatedAt" DESC, n.id LIMIT 30 OFFSET ${offset}
  `
  return NextResponse.json(rows, { headers })
}
