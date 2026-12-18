import { queueLectureFile } from '@/shared/lib/lecture/syncFiles'
import { NextResponse } from 'next/server'
import { prisma } from '@/shared/prisma/prisma'
import { getLectureUser } from '@/shared/lib/lecture/access'

export async function POST(request: Request) {
  const user = await getLectureUser()
  if (!user) return NextResponse.json({}, {status:401})
  const raw = await request.text()
  if (raw.length > 4_000_000) return NextResponse.json({}, {status:413})
  let body
  try { body = JSON.parse(raw) } catch { return NextResponse.json({}, {status:400}) }
  if (!body || typeof body.id !== 'string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.id) || typeof body.title !== 'string' || body.doc?.type !== 'doc' || !Array.isArray(body.doc.content)) return NextResponse.json({}, {status:400})
  const id = body.id
  // A retry after a lost response must open the original import.
  const row = await prisma.lectureNote.upsert({
    where:{id}, update:{}, create:{id, ownerId:user.id, ownerRole:user.role, title:body.title.trim().slice(0,200), status:'READY', docJson:body.doc},
    select:{ownerId:true,ownerRole:true,docVersion:true},
  })
  if (row.ownerId !== user.id || row.ownerRole !== user.role) return NextResponse.json({}, {status:409})
  queueLectureFile(id, row.docVersion)
  return NextResponse.json({id})
}
