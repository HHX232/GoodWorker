import {listedTeacher} from '@/shared/lib/listedTeacher'
import { prisma } from '@/shared/prisma/prisma'
import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/shared/lib/tutorFiles/adminGuard'
import { getStoragePricing, setStoragePrice, STORAGE_BILLING_ENABLED } from '@/shared/lib/tutorFiles/billing'
import { getStorageAdminIds, getStorageLimits } from '@/shared/lib/tutorFiles/storage'
import { ADMIN_QUOTA_GB, GB } from '@/shared/lib/tutorFiles/constants'
import { MAX_FILE_MB_RANGE, QUOTA_GB_RANGE } from '@/shared/lib/tutorFiles/constants'

const MAX_PRICE_CENTS = 100_000

// GET /api/admin/storage — settings (quota, per-file cap, price when billing
// is on), totals and owners with files, folders or notes, heaviest first.
export async function GET() {
  const denied = await requireAdmin()
  if (denied) return denied
  try {
    const [limits, pricing, usage, folderCounts, unindexed, studentSettings, studentFiles, studentFolders, notes] = await Promise.all([
      getStorageLimits(),
      getStoragePricing(),
      prisma.tutorFile.groupBy({ by: ['teacherId'], _sum: { sizeBytes: true }, _count: { _all: true } }),
      prisma.tutorFolder.groupBy({ by: ['teacherId'], _count: { _all: true } }),
      prisma.tutorFile.count({ where: { teacher: listedTeacher, contentText: null } }),
      prisma.storageSettings.findUnique({ where: { id: 'global' }, select: { studentQuotaGb: true } }),
      prisma.studentFile.groupBy({ by: ['studentId'], _sum: { sizeBytes: true }, _count: true }),
      prisma.studentFolder.groupBy({ by: ['studentId'], _count: true }),
      // Match lectureStorageBytes in bulk. An exported recording is already in file usage.
      prisma.$queryRaw<{ ownerId: string; ownerRole: string; count: number; bytes: number }[]>`
        WITH media AS (
          SELECT "lectureId", sum("sizeBytes") AS bytes FROM "LecturePhoto" GROUP BY 1
          UNION ALL
          SELECT c."lectureId", sum(c."audioBytes") FROM "LectureChunk" c
          JOIN "LectureNote" n ON n.id = c."lectureId"
          WHERE c."audioKey" IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM "StudentFile" WHERE "lectureNoteId" = n.id AND "studentId" = n."ownerId"
              AND n."ownerRole" = 'STUDENT' AND "mimeType" LIKE 'audio/%'
            UNION ALL
            SELECT 1 FROM "TutorFile" WHERE "lectureNoteId" = n.id AND "teacherId" = n."ownerId"
              AND n."ownerRole" = 'TEACHER' AND "mimeType" LIKE 'audio/%'
          ) GROUP BY 1
        )
        SELECT "ownerId", "ownerRole"::text AS "ownerRole", count(DISTINCT id)::int AS count, coalesce(sum(bytes),0)::float8 AS bytes
        FROM "LectureNote" LEFT JOIN media ON "lectureId" = id GROUP BY 1,2
      `,
    ])
    const teacherNotes = new Map(notes.filter(n => n.ownerRole === 'TEACHER').map(n => [n.ownerId, n]))
    const studentNotes = new Map(notes.filter(n => n.ownerRole === 'STUDENT').map(n => [n.ownerId, n]))
    const filesByStudent = new Map(studentFiles.map(f => [f.studentId, f]))
    const foldersByStudent = new Map(studentFolders.map(f => [f.studentId, f._count]))
    const students = await prisma.student.findMany({
      where: { id: { in: [...filesByStudent.keys(), ...foldersByStudent.keys(), ...studentNotes.keys()] } },
      select: { id: true, name: true, email: true, avatarUrl: true, isVip: true, vipExpiresAt: true },
    })
    const ids = [...new Set([...teacherNotes.keys(), ...usage.map(u => u.teacherId), ...folderCounts.map(f => f.teacherId)])]
    const teachers = await prisma.teacher.findMany({
      where: { ...listedTeacher, id: { in: ids } },
      select: { id: true, name: true, email: true, avatarUrl: true, isVip: true, vipExpiresAt: true },
    })
    const adminIds = await getStorageAdminIds(teachers.map(t => t.id))
    const now = new Date()
    const foldersBy = new Map(folderCounts.map(f => [f.teacherId, f._count._all]))
    const usageBy = new Map(usage.map(u => [u.teacherId, u]))
    const tutors = teachers
      .map(t => ({
        role: 'TEACHER',
        notes: teacherNotes.get(t.id)?.count ?? 0,
        id: t.id,
        name: t.name,
        email: t.email,
        avatarUrl: t.avatarUrl,
        isVip: t.isVip && (t.vipExpiresAt === null || t.vipExpiresAt > now),
        isAdmin: adminIds.has(t.id),
        quotaBytes: adminIds.has(t.id) ? ADMIN_QUOTA_GB * GB : limits.quotaBytes,
        usedBytes: (usageBy.get(t.id)?._sum.sizeBytes ?? 0) + (teacherNotes.get(t.id)?.bytes ?? 0),
        files: usageBy.get(t.id)?._count._all ?? 0,
        folders: foldersBy.get(t.id) ?? 0,
      }))
      .concat(students.map(t => ({
        role: 'STUDENT',
        id: t.id, name: t.name, email: t.email, avatarUrl: t.avatarUrl,
        isVip: t.isVip && (t.vipExpiresAt === null || t.vipExpiresAt > now),
        isAdmin: false,
        quotaBytes: (studentSettings?.studentQuotaGb ?? 5) * GB,
        usedBytes: (filesByStudent.get(t.id)?._sum.sizeBytes ?? 0) + (studentNotes.get(t.id)?.bytes ?? 0),
        files: filesByStudent.get(t.id)?._count ?? 0,
        folders: foldersByStudent.get(t.id) ?? 0,
        notes: studentNotes.get(t.id)?.count ?? 0,
      })))
      .sort((a, b) => b.usedBytes - a.usedBytes)

    return NextResponse.json({
      settings: { quotaGb: limits.quotaGb, maxFileMb: limits.maxFileMb, studentQuotaGb: studentSettings?.studentQuotaGb ?? 5 },
      adminQuotaGb: ADMIN_QUOTA_GB,
      billingEnabled: STORAGE_BILLING_ENABLED,
      priceCentsPerGbMonth: pricing?.priceCentsPerGbMonth ?? null,
      totals: {
        usedBytes: tutors.reduce((n, t) => n + t.usedBytes, 0),
        files: tutors.reduce((n, t) => n + t.files, 0),
        folders: tutors.reduce((n, t) => n + t.folders, 0),
        tutors: tutors.length,
        notes: tutors.reduce((n, t) => n + t.notes, 0),
        overQuota: tutors.filter(t => t.usedBytes > t.quotaBytes).length,
        unindexed,
      },
      tutors,
    })
  } catch (e) {
    console.error('[GET /api/admin/storage]', e)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}

// PATCH /api/admin/storage {quotaGb?, maxFileMb?, studentQuotaGb?, priceCentsPerGbMonth?}
export async function PATCH(req: NextRequest) {
  const denied = await requireAdmin()
  if (denied) return denied
  try {
    const body = await req.json().catch(() => ({}))
    const int = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) ? v : null)
    const data: { quotaGb?: number; maxFileMb?: number; studentQuotaGb?: number } = {}
    if (body.quotaGb !== undefined) {
      const v = int(body.quotaGb)
      if (v === null || v < QUOTA_GB_RANGE.min || v > QUOTA_GB_RANGE.max) return NextResponse.json({ error: `quotaGb must be ${QUOTA_GB_RANGE.min}..${QUOTA_GB_RANGE.max}` }, { status: 400 })
      data.quotaGb = v
    }
    if (body.studentQuotaGb !== undefined) {
      const v = int(body.studentQuotaGb)
      if (v === null || v < QUOTA_GB_RANGE.min || v > QUOTA_GB_RANGE.max) return NextResponse.json({ error: `studentQuotaGb must be ${QUOTA_GB_RANGE.min}..${QUOTA_GB_RANGE.max}` }, { status: 400 })
      data.studentQuotaGb = v
    }
    if (body.maxFileMb !== undefined) {
      const v = int(body.maxFileMb)
      if (v === null || v < MAX_FILE_MB_RANGE.min || v > MAX_FILE_MB_RANGE.max) return NextResponse.json({ error: `maxFileMb must be ${MAX_FILE_MB_RANGE.min}..${MAX_FILE_MB_RANGE.max}` }, { status: 400 })
      data.maxFileMb = v
    }
    if (Object.keys(data).length) {
      await prisma.storageSettings.upsert({ where: { id: 'global' }, update: data, create: { id: 'global', ...data } })
    }
    if (body.priceCentsPerGbMonth !== undefined) {
      const v = int(body.priceCentsPerGbMonth)
      if (!STORAGE_BILLING_ENABLED) return NextResponse.json({ error: 'Billing is not enabled in this build' }, { status: 400 })
      if (v === null || v < 0 || v > MAX_PRICE_CENTS) return NextResponse.json({ error: `priceCentsPerGbMonth must be 0..${MAX_PRICE_CENTS}` }, { status: 400 })
      await setStoragePrice(v)
    }
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('[PATCH /api/admin/storage]', e)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
