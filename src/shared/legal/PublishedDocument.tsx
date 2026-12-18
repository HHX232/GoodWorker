import { analyticsTestMode } from '@/shared/lib/analyticsMode'
import CookieSettingsButton from './CookieSettingsButton'
import Link from 'next/link'
import styles from '../../../app/privacy/privacy.module.css'

const actions: Record<string, [string, string][]> = {
  refund: [['/feedback?request=refund', 'Запросить возврат']],
  'account-deletion': [['/feedback?request=deletion', 'Открыть запрос на удаление']],
  cookies: [['/privacy', 'Политика конфиденциальности']],
  privacy: [['/cookies', 'Политика cookie'], ['/account-deletion', 'Удаление аккаунта'], ['/feedback', 'Обратная связь']],
  terms: [['/privacy', 'Политика конфиденциальности'], ['/feedback', 'Обратная связь']]
}

export function PublishedDocument({ doc }: { doc: { slug: string; title: string; body: string } }) {
  return <main className={styles.page} style={{height:'100dvh', overflowY:'auto'}}>
    <article className={styles.container}>
      <Link href="/" className={styles.back}>На главную</Link>
      <h1 className={styles.h1}>{doc.title}</h1>
      <section className={styles.section} style={{whiteSpace:'pre-wrap', overflowWrap:'anywhere'}}><p>{doc.body}</p></section>
      {doc.slug === 'cookies' && <CookieSettingsButton testMode={analyticsTestMode()} />}
      {actions[doc.slug]?.map(([href,label]) => <p key={href}><Link className={styles.inlineLink} href={href}>{label}</Link></p>)}
    </article>
  </main>
}
