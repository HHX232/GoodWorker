import Link from 'next/link'
import { redirect, notFound } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '@/shared/lib/tutorFiles/adminGuard'
import { prisma } from '@/shared/prisma/prisma'
import { builtins, documentPath, published, validSlug } from '@/shared/legal/documents'
import defaults from '@/shared/legal/defaults.json'
import styles from './style.module.css'

const locales = ['ru','en','hi','zh']
async function publish(form: FormData) {
  'use server'
  if (await requireAdmin()) notFound()
  const field = (name: string) => String(form.get(name) ?? '').trim()
  const slug = field('slug'), locale = field('locale'), title = field('title'), body = field('body')
  const version = Number(field('version'))
  if (!validSlug(slug) || !locales.includes(locale) || !title || title.length > 200 || !body || body.length > 100000 || !Number.isSafeInteger(version) || version < 0) throw new Error('Проверьте адрес, заголовок и текст.')
  const result = version === 0
    ? await prisma.legalDocument.createMany({ data: [{ slug, locale, title, body }], skipDuplicates: true })
    : await prisma.legalDocument.updateMany({ where: { slug, locale, version }, data: { title, body, version: { increment: 1 } } })
  const url = '/admin/documents?slug=' + slug + '&locale=' + locale
  if (!result.count) redirect(url + '&status=conflict')
  revalidatePath(documentPath(slug))
  redirect(url + '&status=saved')
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string,string>> }) {
  if (await requireAdmin()) notFound()
  const q = await searchParams
  const locale = locales.includes(q.locale) ? q.locale : 'ru'
  const slug = q.slug || 'privacy', isNew = slug === '_new'
  const rows = await prisma.legalDocument.findMany({ select:{slug:true}, distinct:['slug'], orderBy:{slug:'asc'} })
  const doc = isNew ? null : await published(slug, locale)
  const messages = (await import(`../../../messages/${locale}.json`)).default
  const strings = messages[slug === 'privacy' ? 'PrivacyPage' : 'TermsPage'] as Record<string,string>
  const initial = doc ?? defaults[slug as keyof typeof defaults] ?? (['terms','privacy'].includes(slug) ? {
    title:strings.title,
    body:Object.entries(strings).filter(([k])=> k === 'updated' || k.startsWith('section')).map(([,v])=>v.replace(/<[^>]+>/g,'')).join('\n\n')
  } : {title:'',body:''})
  return <main className={styles.page}>
    <Link href="/admin">← Админка</Link><h1>Юридические документы</h1>
    <form><label>Документ<select name="slug" defaultValue={slug}>{Array.from(new Set([...builtins,...rows.map(r=>r.slug)])).map(s=><option key={s}>{s}</option>)}<option value="_new">Новый документ</option></select></label>
      <label>Язык<select name="locale" defaultValue={locale}>{locales.map(l=><option key={l}>{l}</option>)}</select></label><button>Открыть</button></form>
    {q.status && <p role="status">{q.status === 'saved' ? 'Документ опубликован.' : 'Документ уже изменён. Проверьте текущую версию.'}</p>}
    <form key={slug+locale+(doc?.version ?? 0)} action={publish}>
      <input type="hidden" name="locale" value={locale}/><input type="hidden" name="version" value={doc?.version ?? 0}/>
      <label>Адрес страницы<input name="slug" defaultValue={isNew?'':slug} readOnly={!isNew} pattern="[a-z][a-z0-9\-]{0,79}" required placeholder="payment-policy"/></label>
      <label>Заголовок<input name="title" defaultValue={initial.title} maxLength={200} required/></label>
      <label>Текст документа<textarea name="body" defaultValue={initial.body} maxLength={100000} required rows={18}/></label>
      <button>Опубликовать</button>{!isNew && <Link href={documentPath(slug)}>Открыть страницу</Link>}
    </form>
  </main>
}
