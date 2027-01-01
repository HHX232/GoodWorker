import { NextRequest, NextResponse } from 'next/server'
import { getStudentDriveLimits, getStudentUsedBytes } from '@/shared/lib/studentDrive/drive'
import { studentLibrary } from '@/shared/lib/studentDrive/library'
import { getDriveStudentId } from '@/shared/lib/studentDrive/session'

// GET /api/student-files/library?folderId= — one level of the student's own
// drive: subfolders, files, breadcrumbs and the quota line. Reading stays
// open after VIP expires (their files are still theirs); writing needs VIP.
export async function GET(req: NextRequest) {
  try {
    const studentId = await getDriveStudentId()
    if (studentId instanceof NextResponse) return studentId

    if (req.nextUrl.searchParams.get('usage') === '1') {
      const [usedBytes, {quotaBytes, maxFileBytes}] = await Promise.all([
        getStudentUsedBytes(studentId), getStudentDriveLimits(),
      ])
      return NextResponse.json({usedBytes, quotaBytes, maxFileBytes, overageGb: 0, billing: null},
        {headers: {'Cache-Control': 'private, no-store'}})
    }

    return await studentLibrary(studentId, req.nextUrl.searchParams.get('folderId') || null)
  } catch (e) {
    console.error('[GET /api/student-files/library]', e)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
