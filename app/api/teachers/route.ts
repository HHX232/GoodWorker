import {listTeachers} from '@/shared/lib/listTeachers'
import {NextRequest, NextResponse} from 'next/server'

export async function GET(req: NextRequest) {
  try {
    return NextResponse.json(await listTeachers(req.nextUrl.searchParams))
  } catch (error) {
    console.error('[GET /api/teachers]', error)
    return NextResponse.json({error: 'Internal server error'}, {status: 500})
  }
}
