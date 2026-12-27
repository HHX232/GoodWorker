import {useTranslations} from 'next-intl'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import s from './Notes.module.scss'

function Formula({children}: {children: string}) {
  return <div className={s.formula} dangerouslySetInnerHTML={{__html: katex.renderToString(children, {displayMode: true})}} />
}

function Graph() {
  const t = useTranslations('tutorLesson')
  return (
    <figure className={s.graph}>
      <svg viewBox="0 0 488 310" role="img" aria-label={t('graph')}>
        <defs>
          <pattern id="lesson-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M24 0H0V24" fill="none" stroke="#e5ebf5" />
          </pattern>
        </defs>
        <rect width="488" height="310" fill="url(#lesson-grid)" />
        <path d="M46 282V23m-5 9 5-9 5 9M24 264H462l-9-5m9 5-9 5" stroke="#535f78" strokeWidth="1.6" fill="none" />
        <path d="M168 199H330V100Z" fill="#efe9ff" />
        <path d="M46 199H330V264M168 264V199M46 100H330V199" fill="none" stroke="#8695b2" strokeDasharray="2 5" strokeLinecap="round" strokeWidth="2" />
        <g fill="none" strokeLinecap="round">
          <path d="M87 248.5L420 45" stroke="#9562e5" strokeWidth="3" />
          <path d="M50 222Q109 218 168 199Q249 173 330 100Q365 68.5 400 28" stroke="#2267ec" strokeWidth="4" />
        </g>
        <g fill="#2267ec" stroke="white" strokeWidth="3">
          <circle cx="168" cy="199" r="7" />
          <circle cx="330" cy="100" r="7" />
        </g>
        <g fontFamily="Georgia, serif" fontStyle="italic" fontSize="21" fill="#24324e">
          <text x="24" y="24">y</text><text x="454" y="287">x</text><text x="24" y="287">0</text>
          <text x="168" y="288" textAnchor="middle">x</text><text x="330" y="288" textAnchor="middle">x + Δx</text>
          <text x="147" y="184">A</text><text x="309" y="89">B</text>
          <text x="314" y="39" fill="#2267ec">y = f(x)</text>
          <text x="236" y="223" fill="#7345c5">Δx</text><text x="341" y="157" fill="#7345c5">Δy</text>
        </g>
      </svg>
      <figcaption>{t('caption')}</figcaption>
    </figure>
  )
}

export function Notes() {
  const t = useTranslations('tutorLesson')
  return (
    <article className={s.notes}>
      <header>
        <span>{t('math10')} · {t('derivative')}</span>
        <h2>{t('autoNotesHeading')}</h2>
        <p>{t('definition')}</p>
      </header>
      <div className={s.spread}>
        <section>
          <h3>{t('tangent')}</h3>
          <p>{t('points')}</p>
          <Formula>{String.raw`\Delta y = f(x + \Delta x) - f(x)`}</Formula>
          <p>{t('ratio')}</p>
          <Formula>{String.raw`f'(x) = \lim_{\Delta x \to 0} \frac{f(x + \Delta x) - f(x)}{\Delta x}`}</Formula>
        </section>
        <Graph />
      </div>
    </article>
  )
}
