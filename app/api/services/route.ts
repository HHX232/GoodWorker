import { declinePrefix } from '@/shared/lib/personalServiceReply'
import { prisma } from '@/shared/prisma/prisma'
import { isTutorCategoryId } from '@/shared/lib/tutorDraft'
import { createNotification } from '@/shared/lib/notifications'
import { tplPersonalService } from '@/shared/lib/notificationTemplates'
import { postEventCard } from '@/shared/lib/chat/access'
import { localizeService, enrichServiceWithAI } from '@/lib/postAI'
import { hasAIProvider } from '@/lib/openrouter'
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '../../../auth'
import { cookies } from 'next/headers'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const teacherId = searchParams.get('teacherId')
  const lang = searchParams.get('lang') ?? 'ru'

  if (!teacherId) {
    return NextResponse.json({ error: 'teacherId required' }, { status: 400 })
  }

  try {
    const session = await auth()
    const viewerId = session?.user?.id ?? null
    const isOwner = viewerId === teacherId && ['TEACHER','ADMIN'].includes(session?.user?.role ?? '')
    const editing = isOwner && searchParams.get('editing') === '1'

    const [services, teacher] = await Promise.all([
      prisma.service.findMany({
        where: {
          teacherId,
          // Personal services: only visible to the target student or to the owner
          OR: [
            { isPersonal: false },
            { isPersonal: true, targetStudentId: null },
            ...(isOwner ? [{ isPersonal: true }] : []),
            ...(viewerId && !isOwner ? [{
              isPersonal: true,
              targetStudentId: viewerId,
              bookings: { none: { studentId: viewerId, id: { startsWith: declinePrefix } } },
            }] : []),
          ],
        },
        include: {
          category: { include: { translations: true } },
          promoCodes: isOwner,
          targetStudent: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.teacher.findUnique({ where: { id: teacherId }, select: { langCode: true } }),
    ])

    const localized = services.map((s) => {
      const originalLangCode = s.originalLang ?? teacher?.langCode ?? 'ru'
      return {
        ...(editing ? s : localizeService(s, lang)),
        originalLangCode,
        isTranslated: !editing && !!(s.titleTranslations) && lang !== originalLangCode,
        isPersonal: s.isPersonal,
        isPersonalForMe: s.isPersonal && s.targetStudentId === viewerId,
      }
    })

    return NextResponse.json({ services: localized })
  } catch {
    return NextResponse.json({ error: 'Failed to fetch services' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id || session.user.role !== 'TEACHER' && session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // A login in another tab can change the session while the dashboard is open.
    const expectedTeacher = req.headers.get('X-Expected-Teacher')
    if (expectedTeacher !== null && expectedTeacher !== session.user.id) {
      return NextResponse.json({ error: 'Teacher session changed' }, { status: 403 })
    }
    const body = await req.json()
    const {
      title,
      description,
      photoUrl,
      categoryId,
      duration,
      timeFrom,
      timeTo,
      isGroup,
      price,
      promoCode,
      targetStudentId,
      isPersonal,
      currency,
    } = body

    if (!title || !duration || !timeFrom || !timeTo || price == null) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const cookieStore = await cookies()
    const originalLang = cookieStore.get('NEXT_LOCALE')?.value ?? 'ru'

    // Reuse the request UUID as the primary key for quick public offers. A
    // retry after a lost response must not trigger a second insert or AI job.
    const offerId = req.headers.get('Idempotency-Key')
    if (offerId !== null && (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(offerId) || isPersonal || promoCode)) {
      return NextResponse.json({ error: 'Invalid offer key' }, { status: 400 })
    }
    if (offerId) {
      if (!expectedTeacher) {
        return NextResponse.json({ error: 'Expected teacher required' }, { status: 400 })
      }
      const category = isTutorCategoryId(categoryId)
        ? await prisma.category.findUnique({ where: { id: categoryId }, select: { levelNumber: true } })
        : null
      if (category?.levelNumber !== 1) {
        return NextResponse.json({ error: 'Select a subject from the catalog' }, { status: 400 })
      }
    }
    const service = await prisma.service.create({
      data: {
        ...(offerId ? { id: offerId } : {}),
        teacherId: session.user.id,
        title,
        description: description ?? null,
        photoUrl: photoUrl ?? null,
        categoryId: categoryId ?? null,
        duration: Number(duration),
        timeFrom,
        timeTo,
        isGroup: Boolean(isGroup),
        price: Number(price),
        currency: currency ?? 'BYN',
        isPersonal: Boolean(isPersonal),
        targetStudentId: (isPersonal && targetStudentId) ? targetStudentId : null,
        originalLang,
        ...(promoCode
          ? {
              promoCodes: {
                create: {
                  code: promoCode.code,
                  discount: Number(promoCode.discount),
                  usageLimit: promoCode.usageLimit ? Number(promoCode.usageLimit) : null,
                  conditions: promoCode.conditions ?? null,
                },
              },
            }
          : {}),
      },
      include: {
        category: { include: { translations: true } },
        promoCodes: true,
        targetStudent: { select: { id: true, name: true } },
      },
    }).catch(async error => {
      if (!offerId || error?.code !== 'P2002') throw error
      const existing = await prisma.service.findUnique({
        where: { id: offerId },
        include: { category: { include: { translations: true } }, promoCodes: true, targetStudent: { select: { id: true, name: true } } },
      })
      if (!existing || existing.teacherId !== session.user.id || existing.isPersonal
        || existing.title !== title || existing.categoryId !== (categoryId ?? null)
        || existing.photoUrl !== (photoUrl ?? null)
        || existing.description !== (description ?? null) || existing.isGroup !== Boolean(isGroup)
        || existing.price !== Number(price) || existing.duration !== Number(duration)
        || existing.currency !== (currency ?? 'BYN') || existing.timeFrom !== timeFrom || existing.timeTo !== timeTo) {
        return NextResponse.json({ error: 'Offer key already used' }, { status: 409 })
      }
      return NextResponse.json({ service: existing })
    })
    if (service instanceof NextResponse) return service

    if (hasAIProvider()) {
      enrichServiceWithAI(service.id).catch((e) => console.error('[serviceAI]', e))
    }

    if (isPersonal && targetStudentId) {
      const svcCurrency: string = body.currency ?? 'BYN'
      const CURRENCY_SYMBOLS: Record<string, string> = {
        RUB: '₽', EUR: '€', USD: '$', BYN: 'Br', GBP: '£', UAH: '₴', KZT: '₸',
      }
      const sym = CURRENCY_SYMBOLS[svcCurrency] ?? svcCurrency
      await createNotification({
        type: 'PERSONAL_SERVICE',
        ...tplPersonalService(title, Number(price), sym),
        payload: {
          serviceId: service.id,
          serviceTitle: title,
          price: Number(price),
          currency: svcCurrency,
        },
        studentId: targetStudentId,
      })

      // Chat event card (R14) — same payload as the notification above, plus
      // teacherId so EventCard can link straight to the booking flow
      // (/users/[teacherId]?openService=[serviceId] — there's no standalone
      // /services/[id] page, booking happens inline on the profile).
      await postEventCard({
        teacherId: session.user.id,
        studentId: targetStudentId,
        eventType: 'PERSONAL_SERVICE',
        payload: {
          serviceId: service.id,
          serviceTitle: title,
          price: Number(price),
          currency: svcCurrency,
          teacherId: session.user.id,
        },
      }).catch(e => console.error('[POST /api/services] postEventCard failed', e))
    }

    return NextResponse.json({ service }, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Failed to create service' }, { status: 500 })
  }
}
