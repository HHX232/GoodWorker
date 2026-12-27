import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/shared/lib/tutorFiles/adminGuard'
import { studentLibrary } from '@/shared/lib/studentDrive/library'

export async function GET(req: NextRequest) {
  const denied = await requireAdmin()
  if (denied) return denied
  const id = req.nextUrl.searchParams.get('studentId')
  if (!id) return NextResponse.json({}, { status: 400 })
  return studentLibrary(id, req.nextUrl.searchParams.get('folderId') || null)
}
