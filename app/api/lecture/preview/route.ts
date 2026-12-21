import { trackHome } from '@/shared/lib/homeMetrics'
import { createHash } from 'node:crypto'
import { prisma } from '@/shared/prisma/prisma'
import { getLectureUser } from '@/shared/lib/lecture/access'
import { chargeForAICall, requireWalletBalance, InsufficientBalanceError, insufficientBalanceResponse } from '@/shared/lib/wallet/wallet'
import { documentTypes } from '@/shared/lib/lecture/documentTypes'
import { NextRequest, NextResponse } from 'next/server'
import { buildFileNotes, buildOriginalNotes } from '@/shared/lib/lecture/fileNotes'
import { hasAIProvider } from '@/lib/openrouter'
import { getIp, limits } from '@/shared/api/rate-limit'
import { fromPdf, extractText } from '@/shared/lib/tutorFiles/extractText'
import { isSttConfigured, SttBusyError, transcribe } from '@/shared/lib/lecture/stt'

export const maxDuration = 600
const SAMPLE_RATE = 16000
const MAX_PCM_BYTES = 2 * SAMPLE_RATE * 600
const fail = (error: string, status: number) => NextResponse.json({ error }, { status })

async function readFile(req: NextRequest, limit: number) {
  const reader = req.body?.getReader()
  if (!reader) return Buffer.alloc(0)
  const chunks: Uint8Array[] = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) return Buffer.concat(chunks, size)
    size += value.byteLength
    if (size > limit) { await reader.cancel(); return null }
    chunks.push(value)
  }
}

async function audioText(pcm: Buffer) {
  const text: string[] = []
  const minute = 2 * SAMPLE_RATE * 60
  for (let offset = 0; offset < pcm.length; offset += minute) {
    const chunk = pcm.subarray(offset, offset + minute)
    const header = Buffer.alloc(44)
    header.write('RIFF'); header.writeUInt32LE(36 + chunk.length, 4)
    header.write('WAVEfmt ', 8); header.writeUInt32LE(16, 16)
    header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22)
    header.writeUInt32LE(SAMPLE_RATE, 24); header.writeUInt32LE(SAMPLE_RATE * 2, 28)
    header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34)
    header.write('data', 36); header.writeUInt32LE(chunk.length, 40)
    const result = await transcribe(Buffer.concat([header, chunk]), 'audio/wav', 'draft', text.at(-1) ?? '', 'auto')
    text.push(result.text)
  }
  return text.join(' ').trim()
}

export async function POST(req: NextRequest) {
  const mime = req.headers.get('content-type')
  const batch = mime?.startsWith('multipart/form-data;')
  const pdf = mime === 'application/pdf'
  const audio = mime === 'application/octet-stream'
  const extension = documentTypes.find(type => type.mime === mime)?.ext
  const topic = mime === 'text/plain' && req.headers.get('x-lecture-input') === 'topic'
  const photo = mime === 'image/jpeg' || mime === 'image/png' || mime === 'image/webp'
  if (!photo && !batch && !pdf && !audio && !extension) return fail('Формат файла не поддерживается.', 415)
  const limit = topic ? 1600 : photo ? 15 * 1024 * 1024 : !audio ? 20 * 1024 * 1024 + (batch ? 65536 : 0) : MAX_PCM_BYTES
  if (Number(req.headers.get('content-length')) > limit) return fail('Файл слишком большой.', 413)
  if (!hasAIProvider() || (audio && !isSttConfigured())) return fail('Обработка временно недоступна.', 503)
  let reservation: string | undefined
  try {
    const user = await getLectureUser()
    if (user) await requireWalletBalance(user)
    const guestLimit = () => NextResponse.json({error:'Бесплатный конспект уже использован. Войдите для следующей загрузки.', code:'GUEST_LIMIT'}, {status:403})
    if (!user && req.cookies.get('lecture-preview-used')?.value === '1') return guestLimit()
    if (!user && !await limits.ip('lecture-preview:' + getIp(req))) return fail('Слишком много запросов. Попробуйте через 15 минут.', 429)
    if (!user) {
      // The unique key also serializes two simultaneous first uploads.
      const key = 'lecture-first:' + createHash('sha256').update(getIp(req)).digest('hex')
      await prisma.rateLimit.deleteMany({ where:{key, resetAt:{lt:new Date()}} })
      try {
        const row = await prisma.rateLimit.create({data:{key, resetAt:new Date(Date.now()+20*60_000)}})
        reservation = row.id
      } catch (e) {
        if (e && typeof e === 'object' && 'code' in e && e.code === 'P2002') return guestLimit()
        throw e
      }
    }
    const bytes = await readFile(req, limit)
    if (!bytes) return fail('Файл слишком большой.', 413)
    if (!bytes.length || (audio && bytes.length % 2)) return fail('Файл пуст или повреждён.', 400)
    let source = ''
    if (topic) {
      source = bytes.toString('utf8').trim()
      if (source.length < 2 || source.length > 300) return fail('Укажите тему от 2 до 300 символов.', 400)
    } else if (photo) {
      const signature = mime === 'image/jpeg' ? bytes.subarray(0,3).toString('hex') === 'ffd8ff'
        : mime === 'image/png' ? bytes.subarray(0,8).toString('hex') === '89504e470d0a1a0a'
        : bytes.toString('ascii',0,4) === 'RIFF' && bytes.toString('ascii',8,12) === 'WEBP'
      if (!signature) return fail('Выберите фото JPEG, PNG или WebP.', 400)
    } else if (batch) {
      const form = await new Response(new Uint8Array(bytes), {headers:{'Content-Type':mime!}}).formData().catch(() => null)
      const files = form?.getAll('files') ?? []
      if (!files.length || files.length > 10) return fail('Выберите до 10 документов.',400)
      const budget = {pages:10}
      const parts: string[] = []
      let total = 0
      for (const file of files) {
        if (typeof file === 'string' || !file.size) return fail('Выберите непустые документы.',400)
        total += file.size
        if (total > 20 * 1024 * 1024) return fail('Общий размер файлов превышает 20 МБ.',413)
        const ext = file.name.split('.').pop()?.toLowerCase()
        const type = documentTypes.find(item => item.ext === ext)
        if (!type && ext !== 'pdf') return fail('Выберите документы поддерживаемого формата.',415)
        const buffer = Buffer.from(await file.arrayBuffer())
        try {
          const content = type ? await extractText(buffer,file.name,type.mime) : await fromPdf(buffer,10,budget)
          if (!content.trim()) return fail('Нет текста в файле «'+file.name+'».',422)
          parts.push(file.name+'\n'+content.trim())
        } catch (error) {
          if (error instanceof RangeError && error.message === 'PDF_PAGE_LIMIT') return fail('Выберите PDF общим объёмом до 10 страниц.',422)
          return fail('Не удалось прочитать «'+file.name+'».',422)
        }
      }
      source = parts.join('\n\n')
      if (source.length > (user ? 90000 : 20000)) return fail('Слишком много текста. Выберите меньше документов.',422)
    } else source = pdf ? await fromPdf(bytes, 10).catch(()=> '').then(text=>text.trim()) : audio ? await audioText(bytes) : await extractText(bytes, 'lecture.'+extension, mime!)
    if (!photo && !source) return fail(pdf ? 'Не удалось извлечь текст. Выберите PDF с текстовым слоем.' : audio ? 'В записи не обнаружена речь.' : 'В документе не найден текст.', 422)
    const requested = req.headers.get('x-lecture-compression')
    const compression = user && (requested === 'none' || requested === 'strong') ? requested : 'medium'
    const { text, doc, usage } = photo
      ? await buildOriginalNotes({photo: {mimeType: mime, base64: bytes.toString('base64')}}, compression)
      : topic ? await buildOriginalNotes({topic: source}, compression)
      : await buildFileNotes(source.slice(0, user || pdf || audio ? 90000 : 20000), compression)
    const chargedCents = user ? (await chargeForAICall(user, 'lecture/preview', usage, new Date())).costCents : 0
    const response = NextResponse.json({ text, doc, chargedCents }, { headers:{'Cache-Control':'no-store'} })
    if (reservation) {
      await prisma.rateLimit.update({where:{id:reservation},data:{resetAt:new Date('9999-12-31T00:00:00Z')}})
      reservation = undefined
      response.cookies.set('lecture-preview-used','1',{httpOnly:true,sameSite:'lax',path:'/',maxAge:365*86400})
    }
    await trackHome('notes')
    return response
  } catch (e) {
    if (e instanceof Error && e.message === 'NO_READABLE_NOTES') return fail('Не удалось разобрать материал. Уточните тему или выберите более чёткое фото.',422)
    if (e instanceof InsufficientBalanceError) return insufficientBalanceResponse(e)
    if (e instanceof SttBusyError) return fail('Распознавание занято. Попробуйте чуть позже.', 503)
    return fail('Не удалось подготовить конспект. Попробуйте ещё раз.', 502)
  } finally {
    if (reservation) await prisma.rateLimit.deleteMany({where:{id:reservation}})
  }
}
