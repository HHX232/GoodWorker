import {useTranslations} from 'next-intl'
import {TutorAction} from '../TutorAction'
import {ArrowUpRight} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import {HeroAccount} from './HeroAccount'
import {HeroIllustration} from './HeroIllustration'
import s from './Hero.module.scss'

export function Hero() {
  const t = useTranslations('tutorLesson')
  return (
    <div className={s.cover}>
      <header className={s.header}>
        <Link href="/" className={s.brand}>
          <Image src="/logos/wordmark-2-light.png" width={180} height={30} alt="GoodWorker" />
        </Link>
        <nav aria-label={t('nav')}>
          <a href="#about">{t('about')}</a>
          <a href="#board">{t('board')}</a>
          <a href="#compare">{t('features')}</a>
          <TutorAction intent="offer" className={s.create}>{t('create')}</TutorAction>
        </nav>
        <HeroAccount />
      </header>
      <section className={s.hero} id="about">
        <div className={s.copy}>
          <h1>{t('headline')}</h1>
          <p>{t('lead')}</p>
          <div className={s.actions}>
            <a className={s.primary} href="/info-teachers/board">{t('tryBoard')}</a>
            <TutorAction className={s.secondary} intent="offer">
              {t('create')} <ArrowUpRight size={20} aria-hidden />
            </TutorAction>
          </div>
        </div>
        <HeroIllustration />
      </section>
    </div>
  )
}
