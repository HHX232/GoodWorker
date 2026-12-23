import {TutorAction} from '../TutorAction'
import {ArrowUpRight} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import {HeroAccount} from './HeroAccount'
import {HeroIllustration} from './HeroIllustration'
import s from './Hero.module.scss'

export function Hero() {
  return (
    <div className={s.cover}>
      <header className={s.header}>
        <Link href="/" className={s.brand}>
          <Image src="/logos/wordmark-2-light.png" width={180} height={30} alt="GoodWorker" />
        </Link>
        <nav aria-label="На этой странице">
          <a href="#about">О сервисе</a>
          <a href="#board">Доска</a>
          <a href="#compare">Возможности</a>
          <TutorAction intent="offer" className={s.create}>Создать предложение</TutorAction>
        </nav>
        <HeroAccount />
      </header>
      <section className={s.hero} id="about">
        <div className={s.copy}>
          <h1>
            GoodWorker —<br />
            бесплатная<br />
            платформа для<br />
            репетиторов
          </h1>
          <p>Проводите уроки по видеосвязи, рисуйте вместе на доске и сохраняйте конспекты. Попробуйте доску без регистрации.</p>
          <div className={s.actions}>
            <a className={s.primary} href="/info-teachers/board">Попробовать доску</a>
            <TutorAction className={s.secondary} intent="offer">
              Создать предложение <ArrowUpRight size={20} aria-hidden />
            </TutorAction>
          </div>
        </div>
        <HeroIllustration />
      </section>
    </div>
  )
}
