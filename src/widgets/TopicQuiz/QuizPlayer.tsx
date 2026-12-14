'use client'

import Link from 'next/link'
import {useEffect, useRef, useState} from 'react'
import {ArrowLeft, ArrowRight, Check, CheckCircle2, Download, LoaderCircle, RotateCcw, X} from 'lucide-react'
import {subjects, type Test, type Subject, type Stage, type SaveState} from '@/shared/lib/topicQuiz/model'
import {authLink} from '@/shared/lib/authReturn'
import {useQuizText} from './copy'
import s from './Quiz.module.scss'

type State = {
  stage: Stage | 'ready' | 'missing' | 'failed'
  topic?: string
  test?: Test
  saveState: SaveState | 'preset'
}
const stages: Stage[] = ['plan', 'draft', 'check']
export function QuizPlayer({id, tutors}: {id: string; tutors: string[]}) {
  const {t} = useQuizText()
  const url = '/api/topic-quiz/' + encodeURIComponent(id)
  const [data, setData] = useState<State>()
  const [error, setError] = useState<'offline' | 'notfound'>()
  const [round, setRound] = useState(0)
  async function save() {
    const setState = (saveState: SaveState) => setData((prev) => (prev ? {...prev, saveState} : prev))
    setState('saving')
    try {
      const response = await fetch(url, {method: 'POST', headers: {'content-type': 'application/json'}, body: '{}'})
      if (!response.ok) throw new Error()
      const result = await response.json()
      setState(result.saveState)
      if (result.saveState === 'saving') setRound((n) => n + 1)
    } catch {
      setState('failed')
    }
  }
  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      try {
        const res = await fetch(url, {signal: controller.signal, cache: 'no-store'})
        if (!res.ok) {
          setError(res.status === 404 ? 'notfound' : 'offline')
          return
        }
        const next: State = await res.json()
        if (controller.signal.aborted) return
        setData(next)
        if (next.test && next.saveState === 'login') {
          void save()
          return
        }
        if (stages.some((v) => v === next.stage) || (next.test && ['pending', 'saving'].includes(next.saveState)))
          timer = setTimeout(poll, 2300)
      } catch {
        if (!controller.signal.aborted) setError('offline')
      }
    }
    void poll()
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
    // The route remounts this component by id. Saving a claimed quiz also uses the current URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, round])

  const test = data?.test
  const storage = data?.saveState
  const busy = data && stages.some((v) => v === data.stage)
  return (
    <div className={s.theme}>
      <nav className={s.nav}>
        <Link href='/topic-quiz'>
          <ArrowLeft size={18} />
          {t.list}
        </Link>
        {test && (
          <a download href={url + '?download=1'}>
            <Download size={18} />
            {t.download}
          </a>
        )}
      </nav>
      {test ? (
        <>
          <Session id={id} test={test} tutors={tutors} />
          {storage !== 'preset' && (
            <div className={s.storage} aria-live='polite'>
              {storage === 'guest' ? (
                <Link href={authLink('/login', '/topic-quiz/' + id)}>
                  {t.login}
                  <ArrowRight size={17} />
                </Link>
              ) : storage === 'saved' ? (
                <>
                  <span>
                    <CheckCircle2 size={18} />
                    {t.saved}
                  </span>
                  <Link href={'/lecture/' + id}>
                    {t.file}
                    <ArrowRight size={17} />
                  </Link>
                </>
              ) : storage === 'pending' || storage === 'saving' || storage === 'login' ? (
                <span>
                  <LoaderCircle size={18} className={s.spin} />
                  {t.pending}
                </span>
              ) : (
                <>
                  <span>{storage === 'quota' ? t.quota : storage === 'access' ? t.access : t.storageError}</span>
                  <button type='button' onClick={() => void save()}>
                    {t.save}
                  </button>
                </>
              )}
            </div>
          )}
        </>
      ) : error || data?.stage === 'failed' || data?.stage === 'missing' ? (
        <section className={s.message} role='alert'>
          <h1>{error ? t[error] : data?.stage === 'missing' ? t.missing : t.error}</h1>
          {error === 'offline' ? (
            <button
              className={s.primary}
              onClick={() => {
                setError(undefined)
                setRound((n) => n + 1)
              }}
            >
              {t.retry}
            </button>
          ) : (
            <Link href='/topic-quiz' className={s.primary}>
              {t.list}
              <ArrowRight size={18} />
            </Link>
          )}
        </section>
      ) : (
        <section className={s.message} role='status'>
          <h1>{data?.topic ?? t.loading}</h1>
          {busy &&
            stages.map((step, i) => {
              const current = stages.findIndex((v) => v === data.stage)
              return (
                <div key={step} data-step={i <= current}>
                  {current === i ? (
                    <LoaderCircle className={s.spin} size={19} />
                  ) : i < current ? (
                    <Check size={19} />
                  ) : (
                    <span>{i + 1}</span>
                  )}
                  {t[step]}
                </div>
              )
            })}
        </section>
      )}
    </div>
  )
}

function Session({id, test, tutors}: {id: string; test: Test; tutors: string[]}) {
  const {t} = useQuizText()
  const {questions, topic, subject, level} = test
  const [answers, setAnswers] = useState<number[]>([])
  const [index, setIndex] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const key = 'gw-topic-answers:' + id
  const selected = answers[index]
  const current = questions[index]
  const count = questions.length
  const correct = answers.filter((value, i) => value === questions[i].answer).length
  const course = subjects[subject as Subject]
  useEffect(() => {
    try {
      const a = JSON.parse(sessionStorage.getItem(key) ?? 'null')
      if (
        a &&
        Array.isArray(a.answers) &&
        Number.isInteger(a.index) &&
        a.index >= 0 &&
        a.index <= count &&
        a.answers.length <= count &&
        [a.index, a.index + 1].includes(a.answers.length) &&
        a.answers.every((v: unknown) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 4)
      ) {
        setAnswers(a.answers)
        setIndex(a.index)
      }
    } catch {}
  }, [key, count])
  function move(values: number[], position: number) {
    setAnswers(values)
    setIndex(position)
    try {
      sessionStorage.setItem(key, JSON.stringify({answers: values, index: position}))
    } catch {}
    if (index !== position) {
      heading.current?.focus({preventScroll: true})
      window.scrollTo({top: 0, behavior: 'instant'})
    }
  }
  return (
    <section className={s.session}>
      <small>
        {t[subject as Subject]} · {t[level]}
      </small>
      <h1 ref={heading} tabIndex={-1}>
        {topic}
      </h1>
      {current ? (
        <>
          <div className={s.progress}>
            <span>
              {t.question} {index + 1} / {count}
            </span>
            <span>
              {correct} {t.correct}
            </span>
          </div>
          <progress value={answers.length} max={count} aria-label={t.result} />
          <h2>{current.text}</h2>
          <div className={s.options}>
            {current.options.map((option, i) => {
              const right = i === current.answer
              return (
                <button
                  type='button'
                  key={index + '-' + i}
                  disabled={selected !== undefined}
                  data-answer={
                    selected === undefined ? undefined : right ? 'right' : selected === i ? 'wrong' : undefined
                  }
                  onClick={() => move([...answers, i], index)}
                >
                  <span>{'ABCD'[i]}</span>
                  <strong>{option}</strong>
                  {selected !== undefined && (right ? <Check size={21} /> : selected === i ? <X size={21} /> : null)}
                </button>
              )
            })}
          </div>
          {selected !== undefined && (
            <div className={s.feedback} role='status'>
              <strong>
                {current.answer === selected ? t.right : t.wrong + ' — ' + current.options[current.answer]}
              </strong>
              <p>{current.why}</p>
              <button className={s.primary} onClick={() => move(answers, index + 1)}>
                {index + 1 === count ? t.finish : t.next}
                <ArrowRight size={19} />
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <div className={s.result}>
            <h2>{t.result}</h2>
            <strong>
              {correct} / {count}
            </strong>
            <Link
              prefetch={false}
              href={course && tutors.includes(course.slug) ? '/teachers/' + course.slug : '/teachers'}
              className={s.primary}
            >
              {t.tutor}
              <ArrowRight size={18} />
            </Link>
            <button type='button' onClick={() => move([], 0)}>
              <RotateCcw size={17} />
              {t.again}
            </button>
          </div>
          <details className={s.review}>
            <summary>{t.answers}</summary>
            {questions.map((q, i) => (
              <div key={i}>
                <strong>
                  {i + 1}. {q.text}
                </strong>
                {answers[i] !== q.answer && (
                  <p>
                    {t.yours} — {q.options[answers[i]]}
                  </p>
                )}
                <p>
                  {t.wrong} — {q.options[q.answer]}
                </p>
                <p>{q.why}</p>
              </div>
            ))}
          </details>
        </>
      )}
    </section>
  )
}
