import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/shared/prisma/prisma'
import { readObject } from '@/shared/lib/lecture/audio'
import { requireAdmin } from '@/shared/lib/tutorFiles/adminGuard'

export const runtime = 'nodejs'

interface Params {
  params: Promise<{ id: string; photoId: string }>
}

export async function GET(_req: NextRequest, { params }: Params) {
  const denied = await requireAdmin()
  if (denied) return denied
  try {
    const { id, photoId } = await params
    const photo = await prisma.lecturePhoto.findFirst({ where: { id: photoId, lectureId: id } })
    const bytes = photo ? await readObject(photo.key) : null
    if (!photo || !bytes) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        'Content-Type': photo.mimeType,
        'Content-Security-Policy': 'sandbox',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
      },
    })
  } catch (e) {
    console.error('[GET /api/lecture/admin/[id]/photos/[photoId]]', e)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
