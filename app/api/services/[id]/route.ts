import { Prisma } from '@prisma/client'
import { prisma } from '@/shared/prisma/prisma'
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '../../../../auth'

interface Params {
  params: Promise<{ id: string }>
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const session = await auth()
    if (!session?.user?.id || session.user.role !== 'TEACHER' && session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    const service = await prisma.service.findUnique({ where: { id } })
    if (!service) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }
    if (service.teacherId !== session.user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    await prisma.service.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Failed to delete service' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const session = await auth()
    if (!session?.user?.id || (session.user.role !== 'TEACHER' && session.user.role !== 'ADMIN')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const service = await prisma.service.findUnique({ where: { id } })
    if (!service) return NextResponse.json({ error: 'Not found' }, { status: 404 })
    if (service.teacherId !== session.user.id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    const body = await req.json()
    const { title, description, photoUrl, categoryId, duration, timeFrom, timeTo, isGroup, price, currency, promoCode } = body
    if (promoCode && (typeof promoCode.code !== 'string' || !promoCode.code.trim() || promoCode.code.length > 20 ||
      !Number.isInteger(promoCode.discount) || promoCode.discount < 1 || promoCode.discount > 100 ||
      (promoCode.usageLimit != null && (!Number.isInteger(promoCode.usageLimit) || promoCode.usageLimit < 1)) ||
      (promoCode.conditions != null && (typeof promoCode.conditions !== 'string' || promoCode.conditions.length > 200)))) {
      return NextResponse.json({error: 'Invalid promo'}, {status:400})
    }

    const updated = await prisma.service.update({
      where: { id },
      data: {
        ...(promoCode && {promoCodes: {create: {
          code: promoCode.code.trim().toUpperCase(),
          discount: promoCode.discount, usageLimit: promoCode.usageLimit ?? null, conditions: promoCode.conditions ?? null,
        }}}),
        ...(title !== undefined && service.title !== title && {titleTranslations: Prisma.DbNull}),
        ...(description !== undefined && service.description !== description && {descriptionTranslations: Prisma.DbNull}),
        ...(title !== undefined && { title }),
        ...(description !== undefined && { description: description ?? null }),
        ...(photoUrl !== undefined && { photoUrl: photoUrl ?? null }),
        ...(categoryId !== undefined && { categoryId: categoryId ?? null }),
        ...(duration !== undefined && { duration: Number(duration) }),
        ...(timeFrom !== undefined && { timeFrom }),
        ...(timeTo !== undefined && { timeTo }),
        ...(isGroup !== undefined && { isGroup: Boolean(isGroup) }),
        ...(price !== undefined && { price: Number(price) }),
        ...(currency !== undefined && { currency }),
      },
      include: { category: { include: { translations: true } }, promoCodes: true },
    })

    return NextResponse.json({ service: updated })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json({ error: 'promoExists' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Failed to update service' }, { status: 500 })
  }
}
