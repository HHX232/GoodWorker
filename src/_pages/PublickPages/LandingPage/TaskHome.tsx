'use client'

import {useState, useRef, type ReactNode} from 'react'
import PromoVideo from './PromoVideo'
import {useStartLecture} from '@/widgets/Lecture/LectureHome/useStartLecture'
import {useLectureUpload} from '@/widgets/Lecture/LectureHome/LectureUpload'
import {authLink} from '@/shared/lib/authReturn'
import {useLocale} from 'next-intl'
import {useRouter} from 'next/navigation'
import Link from 'next/link'
import {
  ArrowUpRight,
  CalendarDays,
  Video,
  Mic,
  Folder,
  GraduationCap,
  ListChecks,
  Upload,
  AudioLines,
  ChevronDown
} from 'lucide-react'
import {stageTestFile} from '@/shared/lib/testFileTransfer'
import type {SectionId} from './audience'
import s from './TaskHome.module.scss'

const subjects = ['math', 'english', 'physics', 'programming', 'chess'] as const
const tools = [
  ['video', Video, null],
  ['calendar', CalendarDays, '/calendar'],
  ['lecture', Mic, '/lecture'],
  ['files', Folder, '/info-storage'],
  ['course', GraduationCap, '/create-road-map'],
  ['pdf', ListChecks, '/info-pdf-to-test']
] as const

const copy = {
  ru: {
    start: 'Что хотите',
    end: 'сделать?',
    find: 'Найти репетитора',
    subject: 'Выберите предмет',
    show: 'Показать репетиторов',
    notes: 'Сделать конспект',
    test: 'Создать тест',
    drop: 'Перетащите файл сюда',
    choose: 'Выбрать файл',
    tools: 'Инструменты для занятий',
    calendar: 'Календарь',
    video: 'Доска с видеосвязью',
    lecture: 'Живой конспект',
    files: 'Облачный диск',
    course: 'Конструктор курсов',
    quiz: 'Тест из файла',
    open: 'Открыть',
    math: 'Математика',
    english: 'Английский язык',
    physics: 'Физика',
    programming: 'Программирование',
    chess: 'Шахматы',
    invalid: 'Выберите один файл указанного формата до 20 МБ',
    record: 'Записать лекцию'
  },
  en: {
    start: 'What would you like',
    end: 'to do?',
    find: 'Find a tutor',
    subject: 'Select subject',
    show: 'Show tutors',
    notes: 'Summarize a file',
    test: 'Create a quiz',
    drop: 'Drop a file here',
    choose: 'Choose file',
    tools: 'Learning tools',
    calendar: 'Calendar',
    video: 'Video whiteboard',
    lecture: 'Live notes',
    files: 'Cloud storage',
    course: 'Course builder',
    quiz: 'File to quiz',
    open: 'Open',
    math: 'Math',
    english: 'English',
    physics: 'Physics',
    programming: 'Programming',
    chess: 'Chess',
    invalid: 'Choose one supported file up to 20 MB',
    record: 'Record a lecture'
  },
  zh: {
    start: '你想',
    end: '做什么？',
    find: '查找老师',
    subject: '选择学科',
    show: '显示老师',
    notes: '生成摘要',
    test: '创建测验',
    drop: '拖放文件',
    choose: '选择文件',
    tools: '学习工具',
    calendar: '日历',
    video: '视频白板',
    lecture: '实时笔记',
    files: '云盘',
    course: '课程编辑器',
    quiz: '文件转测验',
    open: '打开',
    math: '数学',
    english: '英语',
    physics: '物理',
    programming: '编程',
    chess: '国际象棋',
    invalid: '请选择一个支持的文件（最大20 MB）',
    record: '录制讲座'
  },
  hi: {
    start: 'आप क्या',
    end: 'करना चाहते हैं?',
    find: 'शिक्षक खोजें',
    subject: 'विषय चुनें',
    show: 'शिक्षक देखें',
    notes: 'सारांश बनाएँ',
    test: 'क्विज़ बनाएँ',
    drop: 'फ़ाइल यहाँ छोड़ें',
    choose: 'फ़ाइल चुनें',
    tools: 'अध्ययन के साधन',
    calendar: 'कैलेंडर',
    video: 'वीडियो बोर्ड',
    lecture: 'लाइव नोट्स',
    files: 'क्लाउड',
    course: 'कोर्स बनाएँ',
    quiz: 'फ़ाइल से क्विज़',
    open: 'खोलें',
    math: 'गणित',
    english: 'अंग्रेज़ी',
    physics: 'भौतिकी',
    programming: 'प्रोग्रामिंग',
    chess: 'शतरंज',
    invalid: '20 MB तक की एक फ़ाइल चुनें',
    record: 'व्याख्यान रिकॉर्ड करें'
  }
}

const noteCopy = {
  ru: {
    busy: 'Готовим конспект…',
    file: 'Из файла',
    hint: 'До 10 файлов или живое конспектирование',
    login: 'Войти для новой загрузки'
  },
  en: {
    busy: 'Creating notes…',
    file: 'Upload documents',
    hint: 'Up to 10 documents or record live',
    login: 'Sign in to upload again'
  },
  zh: {
    busy: '生成中…',
    file: '上传文件',
    hint: '最多10份文档或实时录音',
    login: '登录后继续上传'
  },
  hi: {
    busy: 'नोट्स बन रहे हैं…',
    file: 'फ़ाइलें अपलोड करें',
    hint: '10 दस्तावेज़ या लाइव रिकॉर्डिंग',
    login: 'अपलोड करने के लिए लॉग इन करें'
  }
}

export type Access = {signedIn: boolean; guestFileUsed: boolean}

export function useTaskLabels() {
  const locale = useLocale()
  return copy[locale as keyof typeof copy] ?? copy.en
}

export function useNoteActions(access: Access) {
  const locale = useLocale()
  const t = noteCopy[locale as keyof typeof noteCopy] ?? noteCopy.en
  const {signedIn, guestFileUsed} = access
  const {picker, openPicker, used, busy, error, processFiles} = useLectureUpload(signedIn, guestFileUsed)
  const router = useRouter()
  const {start, starting, startingLabel} = useStartLecture(signedIn, () => router.push(authLink('/login', '/lecture')))
  const blocked = !signedIn && used
  return {picker, openPicker, busy, error, processFiles, blocked, signedIn, start, starting, startingLabel, t}
}

function NotesCard({labels, access}: {labels: typeof copy.ru; access: Access}) {
  const {picker, openPicker, busy, error, processFiles, blocked, start, starting, startingLabel, t} = useNoteActions(access)
  return (
    <article
      aria-busy={busy || starting}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault()
        if (!starting) void processFiles(event.dataTransfer.files)
      }}
    >
      <Link className={s.cardHeader} href='/lecture'>
        <div className={s.notes}>
          <span className={s.wave} aria-hidden>
            <Mic size={18} />
            <AudioLines size={26} />
          </span>
        </div>
        <h2>{labels.notes}</h2>
      </Link>
      <input
        hidden
        ref={picker}
        multiple
        type='file'
        accept='.pdf,.txt,.docx,.csv,.pptx,.md,audio/*,.m4a,.mp3,.wav'
        onChange={(event) => void processFiles(event.target.files)}
      />
      <section className={s.noteChoices}>
        {blocked ? (
          <Link className={s.drop} href={authLink('/login', '/lecture')}>
            {t.login}
          </Link>
        ) : (
          <button className={s.drop} title={t.hint} disabled={busy || starting} onClick={openPicker}>
            <Upload size={23} />
            <span aria-live='polite'>{busy ? t.busy : t.file}</span>
          </button>
        )}
        <button className={s.recordNow} disabled={busy || starting} onClick={start}>
          <Mic size={23} />
          {starting ? startingLabel : labels.record}
        </button>
      </section>
      <small className={s.noteHint}>{t.hint}</small>
      {error && <p role='alert'>{error}</p>}
    </article>
  )
}

export function useQuizFile(labels: typeof copy.ru) {
  const input = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const [file, setFile] = useState<File>()
  const [error, setError] = useState('')
  const accept = '.pdf,.txt,.docx,.odt,.rtf'
  function select(files: FileList | null) {
    if (!files?.length) return
    const next = files[0]
    const valid =
      files.length === 1 &&
      next.size > 0 &&
      next.size <= 20000000 &&
      accept.split(',').some((ext) => next.name.toLowerCase().endsWith(ext))
    setFile(valid ? next : undefined)
    setError(valid ? '' : labels.invalid)
  }
  function open() {
    if (!file) return input.current?.click()
    stageTestFile(file)
    router.push('/info-pdf-to-test?from=tasks')
  }

  return {input, file, error, accept, select, open, clear: () => setFile(undefined)}
}

function QuizCard({labels}: {labels: typeof copy.ru}) {
  const {input, file, error, accept, select, open} = useQuizFile(labels)
  return (
    <article
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        select(e.dataTransfer.files)
      }}
    >
      <Link className={s.cardHeader} href='/info-pdf-to-test'>
        <div className={s.test} />
        <h2>{labels.test}</h2>
      </Link>
      <input
        hidden
        ref={input}
        type='file'
        accept={accept}
        onChange={(e) => {
          select(e.target.files)
          e.target.value = ''
        }}
      />
      <button className={s.drop} onClick={() => input.current?.click()}>
        <Upload size={19} />
        {file?.name || labels.drop}
        <small>PDF · TXT · DOCX · ODT · RTF</small>
      </button>
      <button
        className={s.primary}
        onClick={open}
      >
        {file ? labels.test : labels.choose}
      </button>
      {error && <p role='alert'>{error}</p>}
    </article>
  )
}

export default function TaskHome({sections, access}: {access: Access; sections: Record<SectionId, ReactNode>}) {
  const locale = useLocale()
  const labels = useTaskLabels()
  const [subject, setSubject] = useState('')
  return (
    <div className={s.home}>
      <h1>
        {labels.start} <span>{labels.end}</span>
      </h1>
      <div className={s.cards}>
        <NotesCard labels={labels} access={access} />
        <article>
          <Link className={s.cardHeader} href='/teachers'>
            <div className={s.tutor} />
            <h2>{labels.find}</h2>
          </Link>
          <label className={s.subject}>
            <select aria-label={labels.subject} value={subject} onChange={(e) => setSubject(e.target.value)}>
              <option value=''>{labels.subject}</option>
              {subjects.map((slug) => (
                <option key={slug} value={slug}>
                  {labels[slug]}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden size={19} />
          </label>
          <Link className={s.primary} href={subject ? '/teachers/' + subject : '/teachers'}>
            {labels.show}
          </Link>
        </article>
        <QuizCard labels={labels} />
      </div>
      {locale === 'ru' && (
        <nav className={s.exams} aria-label='Подготовка к ЦЭ и ЦТ'>
          <h2>Нужен репетитор для <span>ЦЭ или ЦТ?</span></h2>
          <div>
            {(['math', 'russian', 'english', 'physics'] as const).map((slug) => (
              <Link key={slug} href={'/teachers/' + slug}>
                {slug === 'russian' ? 'Русский' : slug === 'english' ? 'Английский' : labels[slug]}
                <ArrowUpRight size={16} aria-hidden />
              </Link>
            ))}
            <Link href='/teachers' aria-label='Другое — все репетиторы'>
              Другое
              <ArrowUpRight size={16} aria-hidden />
            </Link>
          </div>
        </nav>
      )}
      <div className={s.promo}>
        <PromoVideo />
      </div>
      <h2>{labels.tools}</h2>
      <ToolShowcase sections={sections} labels={labels} />
    </div>
  )
}

export function ToolShowcase({sections, labels, selection, calendarFirst = false}: {
  sections: Record<SectionId, ReactNode>
  labels: typeof copy.ru
  calendarFirst?: boolean
  selection?: [number, (index: number) => void]
}) {
  const localSelection = useState(0)
  const [active, setActive] = selection ?? localSelection
  const items = calendarFirst ? [...tools.slice(1), tools[0]] : tools
  const [id, , href] = items[active]
  return (
    <div className={s.showcase}>
      <div className={s.tabs}>
        {items.map(([key, Icon], i) => (
          <button key={key} aria-pressed={i === active} onClick={() => setActive(i)}>
            <Icon size={21} />
            {labels[key === 'pdf' ? 'quiz' : key]}
          </button>
        ))}
      </div>
      <div className={s.preview} data-tool={id} key={id}>
        {sections[id]}
        {href && <Link href={href}>{labels.open} →</Link>}
      </div>
    </div>
  )
}
