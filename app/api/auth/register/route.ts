import { trackTutorTrial } from '@/shared/lib/tutorMetrics'
import { validCampaign } from '@/shared/lib/activityCampaign'
import { recordSiteActivity } from '@/shared/lib/siteActivity'
import { trackHome } from '@/shared/lib/homeMetrics'
import { registrationCredit } from '@/shared/lib/registrationCredit'
import { langFromRequest } from '@/features/helpers/langCodeFromHeader'
import { applyPromoCode } from '@/lib/applyPromoCode'
import { applyReferralCode } from '@/lib/applyReferralCode'
import { hasAIProvider } from '@/lib/openrouter'
import { refineNameTransliterationWithAI } from '@/lib/postAI'
import { generateOtp, saveOtp, sendOtp, verifyOtp } from '@/shared/api/otp'
import { getIp, limits } from '@/shared/api/rate-limit'
import { tooManyRequests } from '@/shared/api/rate-limit-response'
import { hasCyrillic, transliterateCyrillicToLatin } from '@/shared/lib/transliterate'
import { prisma } from '@/shared/prisma/prisma'
import bcrypt from 'bcryptjs'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

const sendUserSchema = z
  .object({
    step: z.literal('send'),
    name: z.string({ error: 'Name is required' }).min(1, 'Name is required').default(''),
    email: z.string({ error: 'Invalid email' }).email('Invalid email').min(1, 'Email is required'),
    phone: z
  .string()
  .transform((v) => (v?.trim() === '' ? null : v))
  .pipe(z.string().min(7, 'Minimum 7 characters').nullable())
  .optional()
  .nullable(),
    password: z.string({ error: 'Minimum 6 characters' }).min(6, 'Minimum 6 characters').default(''),
    langCode: z.string().default('ru'),
    schoolGrade: z.coerce.number().int().min(1).max(11).optional(),
    courseNumber: z.coerce.number().int().min(1).max(6).optional()
  })

  const sendTeacherSchema = z.object({
    step: z.literal('send'),
    name: z.string({ error: 'Name is required' }).min(1, 'Name is required').default(''),
    email: z.string({ error: 'Invalid email' }).email('Invalid email').min(1, 'Email is required'),
    phone: z
  .string()
  .transform((v) => (v?.trim() === '' ? null : v))
  .pipe(z.string().min(7, 'Minimum 7 characters').nullable())
  .optional()
  .nullable(),
    password: z.string({ error: 'Minimum 6 characters' }).min(6, 'Minimum 6 characters').default(''),
    langCode: z.string().default('ru'),
    categoryIds: z.array(z.string()).min(1, 'At least one category is required').default([]),
    languages: z.array(z.string()).default(['ru'])
  })

  const verifySchema = z.object({
    step: z.literal('verify'),
    otp: z.string().min(6, 'Code must be 6 characters').max(6, 'Code must be 6 characters'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    name: z.string({ error: 'Name is required' }).min(1, 'Name is required'),
    email: z.string({ error: 'Invalid email' }).email('Invalid email'),
    phone: z.string({ error: 'Minimum 7 characters' }).optional(),
    schoolGrade: z.coerce.number().int().min(1).max(11).optional(),
    courseNumber: z.coerce.number().int().min(1).max(6).optional()
  })

function emailAlreadyRegistered(lang: string) {
  const messages: Record<string, string> = {
    ru: 'Этот email уже зарегистрирован. Войдите или восстановите пароль.',
    en: 'This email is already registered. Sign in or reset your password.',
    zh: '此邮箱已注册。请登录或重置密码。',
    hi: 'यह ईमेल पहले से पंजीकृत है। साइन इन करें या पासवर्ड रीसेट करें।',
  }

  return NextResponse.json({ error: messages[lang] ?? messages.en }, { status: 409 })
}

  export async function POST(req: NextRequest) {
     const ip = getIp(req)
     const lang = langFromRequest(req)
  const body = await req.json()
  if(body.step === 'send' && body.userType === 'Teacher'){
   const parsed = sendTeacherSchema.safeParse(body)
   if(!parsed.success){
    return Response.json({ error: parsed.error.message }, { status: 400 })
   }
   const {  email} = parsed.data

    const [byIp, byTarget] = await Promise.all([
      limits.ip(ip),
      limits.target(email),
    ])
    if (!byIp || !byTarget) {
      return tooManyRequests()
    }

    const existing = await prisma.teacher.findUnique({
      where: { email }
    })

    if (existing) {
      return emailAlreadyRegistered(lang)
    }
    const code = generateOtp()
    await saveOtp(email, code)
    await sendOtp(email, code, lang)

    return NextResponse.json({ ok: true })

  }
   if(body.step === 'send' && body.userType === 'User'){
   const parsed = sendUserSchema.safeParse(body)
   if(!parsed.success){
    return Response.json({ error: parsed.error.message }, { status: 400 })
   }
   const { email } = parsed.data
   
    const [byIp, byTarget] = await Promise.all([
      limits.ip(ip),
      limits.target(email),
    ])
    if (!byIp || !byTarget) {
      return tooManyRequests()
    }

    const existing = await prisma.student.findUnique({
      where: { email }
    })

    if (existing) {
      return emailAlreadyRegistered(lang)
    }
    const code = generateOtp()
    await saveOtp(email, code)
    await sendOtp(email, code, lang)

    return NextResponse.json({ ok: true })

  }

  if (body.step === 'verify') {
  const parsed = verifySchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
  }

  const { name, email, phone, password, otp, schoolGrade, courseNumber } = parsed.data

  const rateLimitSuccess = await limits.verify(ip)
  if (!rateLimitSuccess) return tooManyRequests()

  const valid = await verifyOtp(email, otp)
  if (!valid) {
    return NextResponse.json({ error: 'Неверный или истёкший код' }, { status: 400 })
  }

  const hashedPassword = await bcrypt.hash(password, 10)
  const nameTransliterated = hasCyrillic(name) ? transliterateCyrillicToLatin(name) : null

  try {
    let user

    if (body.userType === 'User') {
      user = await prisma.student.create({
        data: {
          ...registrationCredit('STUDENT'),
          name,
          email,
          phone,
          password: hashedPassword,
          langCode: body.langCode ?? 'ru',
          nameTransliterated,
          schoolGrade,
          courseNumber,
        },
        select: { id: true, name: true, email: true, phone: true },
      })
    } else if (body.userType === 'Teacher') {
      user = await prisma.teacher.create({
        data: {
          ...registrationCredit('TEACHER'),
          name,
          email,
          phone,
          password: hashedPassword,
          langCode: body.langCode ?? 'ru',
          nameTransliterated,
          languages: Array.isArray(body.languages) && body.languages.length > 0
            ? body.languages
            : ['ru'],
          categories: {
            create: (body.categoryIds as string[]).map((categoryId: string) => ({
              categoryId,
            })),
          },
        },
        select: { id: true, name: true, email: true, phone: true },
      })
    } else {
      return NextResponse.json({ error: 'Неверный userType' }, { status: 400 })
    }

    // Build full multi-locale transliteration via AI in background (non-blocking)
    if (user && hasAIProvider()) {
      const userType = body.userType === 'Teacher' ? 'teacher' : 'student'
      refineNameTransliterationWithAI(name, user.id, userType).catch(() => {})
    }

    // Apply promo code silently if provided — registration always succeeds regardless
    const promoCode: string | undefined = body.promoCode?.trim()
    let promoResult = null
    if (promoCode && user) {
      const userRole = body.userType === 'Teacher' ? 'TEACHER' : 'STUDENT'
      promoResult = await applyPromoCode(user.id, userRole, promoCode).catch(() => null)
    }

    // Apply referral code silently if provided — registration always succeeds regardless
    const referralCode: string | undefined = body.referralCode?.trim()
    let referralResult = null
    if (referralCode && user) {
      const userRole = body.userType === 'Teacher' ? 'TEACHER' : 'STUDENT'
      referralResult = await applyReferralCode(user.id, userRole, referralCode).catch(() => null)
    }

    const audience = body.userType === 'Teacher' ? 'teacher' : 'student'
    const campaign = validCampaign(req.headers.get('x-gw-campaign'))
    await recordSiteActivity('signup_' + audience, user.id, audience, campaign)
    if (audience === 'teacher') await trackTutorTrial('email')
    await trackHome(audience, campaign)
    return NextResponse.json({ ...user, promoResult, referralResult }, { status: 201 })

  } catch (e) {
    console.error('VERIFY ERROR:', e)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}


    return NextResponse.json({ error: 'Неверный step' }, { status: 400 })

  }
