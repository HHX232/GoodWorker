import {videoStats} from '@/shared/lib/videoRoom/getTeacherCallStats'
import {listedTeacher} from '@/shared/lib/listedTeacher'
import { prisma } from '@/shared/prisma/prisma'
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET() {
  const [students, teachers, courses, calls] = await Promise.all([
    prisma.student.count(),
    prisma.teacher.count({where: listedTeacher}),
    prisma.roadmap.count({ where: { moderationStatus: 'PUBLISHED' } }),
    videoStats().then(s=>s.lessons.length),
  ])

  return NextResponse.json({ students, teachers, courses, calls })
}
