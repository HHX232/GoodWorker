import {useLocale, useTranslations} from 'next-intl'
import {useState} from 'react'
import {Mic, Video} from 'lucide-react'
import {Geometry} from './Geometry'
import s from './Lesson.module.scss'

function English() {
  const t = useTranslations('tutorLesson')
  const [answer, setAnswer] = useState('')
  const correct = answer === 'went'
  return (
    <div className={s.english}>
      <h3>{t('english')}</h3>
      <p lang="en">We <u>played</u> football.</p>
      <p lang="en">Yesterday I <b>{correct ? answer : '___'}</b> to school.</p>
      <div className={s.answers} role="group" aria-label={t('verb')}>
        {['go', 'went', 'goes'].map(word => (
          <button key={word} lang="en" aria-pressed={answer === word} onClick={() => setAnswer(word)}>{word}</button>
        ))}
      </div>
      <span role="status">{answer ? correct ? t('correct') : t('retry') : t('choose')}</span>
      <i className={s.pupil} aria-hidden>{t('student')}</i>
    </div>
  )
}

function Circuit() {
  const t = useTranslations('tutorLesson')
  return (
    <svg viewBox="0 0 420 225" role="img" aria-label={t('circuit')} fill="none">
      <g stroke="#272931" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M200 65H68V178H136M214 65H352V178H203M200 40V90M214 51V79"/>
        <path d="M136 164H203V192H136Z"/>
        <circle cx="352" cy="121" r="25" fill="#ffdc67" stroke="none"/>
        <path d="M335 104L369 138M335 138L369 104"/>
        <circle cx="352" cy="121" r="25"/>
        <path stroke="#0879ff" d="M169 40H185M177 32V48M230 40H246M84 91H139L127 82M139 91L126 99"/>
      </g>
      <g fill="#272931" fontSize="28" fontFamily="Georgia, serif" fontStyle="italic">
        <text x="160" y="151">R</text><text x="102" y="122">I</text>
      </g>
    </svg>
  )
}

export function BoardExamples() {
  const t = useTranslations('tutorLesson')
  const russian = useLocale() === 'ru'
  return (
    <>
      <div className={s.geometry}>
        <h3>{t('geometry')}</h3>
        <Geometry />
        <i className={s.teacher} aria-hidden>{t('teacher')}</i>
      </div>
      <div className={s.blueNote}>{t('subjects')}</div>
      <English />
      <div className={s.physics}>
        <h3>{t('physics')}</h3>
        <Circuit />
      </div>
      <div className={s.message}>
        <b>{t('name')}</b>
        {t('message')}
      </div>
      <div className={s.language}>
        <h3>{t('language')}</h3>
        <svg viewBox="0 0 440 160" role="img" aria-label={t('parts')}>
          <text x="74" y="112" fill="#272931" fontWeight="650" fontSize="51" textLength="292" lengthAdjust="spacingAndGlyphs">{russian ? 'походка' : 'unhelpful'}</text>
          <g fill="none" stroke="#0879ff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
            <path d={russian ? 'M75 66L145 64V74M157 66Q207 14 267 66M276 65L291 49L310 66M320 72H366V122H320Z' : 'M75 61V52H142V61M153 55Q220 13 273 55M284 55L325 32L366 55'} />
          </g>
        </svg>
      </div>
      <div className={s.code}>
        <h3>{t('computing')}</h3>
        <pre lang="en"><em>def</em> <b>square</b>(n):{'\n    '}<em>return</em> n * n{'\n\n'}<b>print</b>(square(<strong>5</strong>))  <span># 25</span></pre>
      </div>
      <div className={s.participants}>
        <div><Mic aria-hidden /></div>
        <div><Mic aria-hidden /></div>
        <span><Video size={16} aria-hidden /> {t('video')}</span>
      </div>
      <div className={s.redNote}>{t('homework')}</div>
    </>
  )
}
