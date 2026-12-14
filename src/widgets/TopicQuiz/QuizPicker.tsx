'use client'

import {useEffect, useState, type FormEvent} from 'react'
import {useRouter} from 'next/navigation'
import Link from 'next/link'
import {ArrowRight, Download, LoaderCircle, Minus, Plus, Sparkles} from 'lucide-react'
import {authLink} from '@/shared/lib/authReturn'
import {catalog} from '@/shared/lib/topicQuiz/catalog'
import {
  cleanTopic,
  config,
  levels,
  questionCount,
  subjects,
  type Level,
  type Subject
} from '@/shared/lib/topicQuiz/model'
import {useQuizText} from './copy'
import s from './Quiz.module.scss'

const pendingKey = 'gw-topic-draft'
export function QuizPicker() {
  const {locale, t} = useQuizText()
  const router = useRouter()
  const [topic, setTopic] = useState('')
  const [level, setLevel] = useState<Level>('medium')
  const [count, setCount] = useState('20')
  const [subject, setSubject] = useState<Subject>('matem')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    try {
      const data = config(JSON.parse(sessionStorage.getItem(pendingKey) ?? 'null'))
      if (data) {
        setTopic(data.topic)
        setLevel(data.level)
        setCount(String(data.count))
      }
    } catch {}
  }, [])
  const valid = !!cleanTopic(topic) && questionCount(Number(count))
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!valid || busy) return
    setBusy(true)
    setError('')
    const draft = JSON.stringify({topic, level, count: Number(count), language: locale})
    try {
      const res = await fetch('/api/topic-quiz', {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: draft
      })
      const data = await res.json()
      if (res.status === 401 && data.error === 'REGISTER') {
        try {
          sessionStorage.setItem(pendingKey, draft)
        } catch {}
        router.push(authLink('/register', '/topic-quiz'))
        return
      }
      if (!res.ok || !data.id) {
        setError(res.status === 429 ? t.wait : t.error)
        setBusy(false)
        return
      }
      try {
        sessionStorage.removeItem(pendingKey)
      } catch {}
      router.push('/topic-quiz/' + data.id)
    } catch {
      setError(t.error)
      setBusy(false)
    }
  }
  return (
    <div className={s.theme}>
      <form className={s.form} onSubmit={submit}>
        <h2 id='study-title'>{t.title}</h2>
        <input
          className={s.topic}
          aria-label={t.topic}
          placeholder={t.hint}
          autoComplete='off'
          maxLength={120}
          required
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
        />
        <div className={s.controls}>
          <fieldset>
            <legend>{t.level}</legend>
            <div className={s.segment}>
              {(Object.keys(levels) as Level[]).map((l) => (
                <button type='button' key={l} aria-pressed={l === level} onClick={() => setLevel(l)}>
                  {t[l]}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>{t.count} · 5–50</legend>
            <div className={s.stepper}>
              <button
                type='button'
                aria-label='−5'
                disabled={Number(count) <= 5}
                onClick={() => setCount(String(Math.max(5, Number(count) - 5)))}
              >
                <Minus size={17} />
              </button>
              <input
                aria-label={t.count}
                type='number'
                inputMode='numeric'
                min='5'
                max='50'
                required
                value={count}
                onChange={(e) => setCount(e.target.value)}
              />
              <button
                type='button'
                aria-label='+5'
                disabled={Number(count) >= 50}
                onClick={() => setCount(String(Math.min(50, Number(count) + 5)))}
              >
                <Plus size={17} />
              </button>
            </div>
          </fieldset>
        </div>
        <button className={s.primary} type='submit' disabled={!valid || busy}>
          {busy ? <LoaderCircle className={s.spin} size={19} /> : <Sparkles size={18} />} {t.create}
        </button>
        {error && <p role='alert'>{error}</p>}
      </form>
      <div className={s.bank}>
        <h2>
          {t.bank} <small>{catalog.length}</small>
        </h2>
        <div className={s.tabs}>
          {(Object.keys(subjects) as Subject[]).map((v) => (
            <button type='button' key={v} aria-pressed={v === subject} onClick={() => setSubject(v)}>
              {t[v]}
            </button>
          ))}
        </div>
        <ul>
          {catalog
            .filter((p) => p.subject === subject)
            .map((test, i) => (
              <li key={test.id}>
                <Link prefetch={false} href={'/topic-quiz/' + test.id}>
                  <span className={s.number}>{String(i + 1).padStart(2, '0')}</span>
                  <div>
                    <strong lang='ru'>{test.topic}</strong>
                    <small>
                      {t[test.level]} · 20 {t.questions}
                    </small>
                  </div>
                  <ArrowRight size={18} />
                </Link>
                <a
                  className={s.icon}
                  aria-label={t.download + ' · ' + test.topic}
                  title={t.download}
                  download
                  href={'/api/topic-quiz/' + test.id + '?download=1'}
                >
                  <Download size={19} />
                </a>
              </li>
            ))}
        </ul>
      </div>
    </div>
  )
}
