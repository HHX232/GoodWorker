import {useState} from 'react'
import {Mic, Video} from 'lucide-react'
import {Geometry} from './Geometry'
import s from './Lesson.module.scss'

function English() {
  const [answer, setAnswer] = useState('')
  const correct = answer === 'went'
  return (
    <div className={s.english}>
      <h3>Английский</h3>
      <p lang="en">We <u>played</u> football.</p>
      <p lang="en">Yesterday I <b>{correct ? answer : '___'}</b> to school.</p>
      <div className={s.answers} role="group" aria-label="Выберите форму глагола">
        {['go', 'went', 'goes'].map(word => (
          <button key={word} lang="en" aria-pressed={answer === word} onClick={() => setAnswer(word)}>{word}</button>
        ))}
      </div>
      <span role="status">{answer ? correct ? 'Верно!' : 'Попробуйте ещё' : 'Выберите ответ'}</span>
      <i className={s.pupil} aria-hidden>Ученик</i>
    </div>
  )
}

function Circuit() {
  return (
    <svg viewBox="0 0 420 225" role="img" aria-label="Электрическая цепь с лампой и резистором" fill="none">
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
  return (
    <>
      <div className={s.geometry}>
        <h3>Геометрия</h3>
        <Geometry />
        <i className={s.teacher} aria-hidden>Репетитор</i>
      </div>
      <div className={s.blueNote}>Все предметы<br/> на одной доске</div>
      <English />
      <div className={s.physics}>
        <h3>Физика</h3>
        <Circuit />
      </div>
      <div className={s.message}>
        <b>Маша К.</b>
        Решила № 5, проверьте, пожалуйста!
      </div>
      <div className={s.russian}>
        <h3>Русский язык</h3>
        <svg viewBox="0 0 440 160" role="img" aria-label="Походка. Приставка по, корень ход, суффикс к, окончание а">
          <text x="74" y="112" fill="#272931" fontWeight="650" fontSize="51" textLength="292" lengthAdjust="spacingAndGlyphs">походка</text>
          <g fill="none" stroke="#0879ff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M75 66L145 64V74M157 66Q207 14 267 66M276 65L291 49L310 66M320 72H366V122H320Z"/>
          </g>
        </svg>
      </div>
      <div className={s.code}>
        <h3>Информатика</h3>
        <pre lang="en"><em>def</em> <b>square</b>(n):{'\n    '}<em>return</em> n * n{'\n\n'}<b>print</b>(square(<strong>5</strong>))  <span># 25</span></pre>
      </div>
      <div className={s.participants}>
        <div><Mic aria-hidden /></div>
        <div><Mic aria-hidden /></div>
        <span><Video size={16} aria-hidden /> Видеосвязь в браузере</span>
      </div>
      <div className={s.redNote}>Задавайте<br/> и проверяйте<br/> домашние задания</div>
    </>
  )
}
