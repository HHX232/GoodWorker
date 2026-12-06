import Link from 'next/link'
import { getLocale, getTranslations } from 'next-intl/server'
import { prisma } from '@/shared/prisma/prisma'
import { builtins, documentPath } from '@/shared/legal/documents'
import styles from '../privacy/privacy.module.css'

export default async function Page() {
  const locale = await getLocale()
  const t = await getTranslations('Footer')
  const rows = await prisma.legalDocument.findMany({where:{locale:{in:['ru',locale]}}, select:{slug:true,title:true,locale:true}, orderBy:{slug:'asc'}})
  const labels = new Map(builtins.map((slug,i)=>[slug,t(['privacy','terms','refund','cookies','deletion'][i])]))
  for (const row of rows) {
    if (row.locale === locale || !labels.has(row.slug)) labels.set(row.slug,row.title)
  }
  return <main className={styles.page} style={{height:'100dvh',overflowY:'auto'}}><article className={styles.container}>
    <Link className={styles.back} href="/">На главную</Link><h1 className={styles.h1}>{t('legalHeading')}</h1>
    <ul className={styles.list}>{Array.from(labels,([slug,title])=><li key={slug}><Link className={styles.inlineLink} href={documentPath(slug)}>{title}</Link></li>)}</ul>
  </article></main>
}
