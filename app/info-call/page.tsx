import Link from 'next/link'
import {getTranslations} from 'next-intl/server'
import {InfoSeo, infoMetadata, toolData} from '@/shared/lib/seo/InfoSeo'
import {VideoSection, CalendarSection} from '@/_pages/PublickPages/LandingPage/LandingPage'
import {FilesPromo} from '@/_pages/PublickPages/LandingPage/FilesPromo/FilesPromo'
import Footer from '@/widgets/Footer/Footer'
import s from '@/_pages/PublickPages/LandingPage/LandingPage.module.scss'
import styles from './page.module.scss'

export const generateMetadata = () => infoMetadata('call')

export default async function CallInfo() {
  const t = await getTranslations('LandingPage')
  const {faq} = await toolData('call')
  const cta = <div className={s.hero_cta} style={{justifyContent:'center'}}>
    <Link href="/call" className={s.btn_dark}>{t('btn_start_lesson')}</Link>
    <Link href="/teachers" className={s.btn_outline}>{t('btn_find_teacher')}</Link>
  </div>
  return <>
    <main className={s.page}>
      <div className={s.container}>
        <header className={styles.hero}>
          <div className={s.eyebrow}>{t('callLabel')}</div>
          <h1>{t('callHeading')}</h1>
          <p className={s.section_text}>{t('callLead')}</p>
          {cta}
        </header>
        <VideoSection />
        <FilesPromo />
        <CalendarSection />
        <section className={styles.faq}>
          <h2 className={s.section_h2}>FAQ</h2>
          {faq.map(({q,a}) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
          {cta}
        </section>
      </div>
      <InfoSeo tool="call" />
    </main>
    <Footer />
  </>
}
