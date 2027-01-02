import {useCallLabels} from '../VideoCallModal/copy'
import {useCopy} from '@/widgets/ProfileB/copy'
import {ChevronDown, History, Keyboard, Video, Mic, LoaderCircle} from 'lucide-react'
import {useSearchParams} from 'next/navigation'
import {useTranslations} from 'next-intl'
import {useId, useState, type FormEventHandler} from 'react'
import s from './CallLauncher.module.scss'

interface LauncherProps {
  student: boolean
  create: () => void
  join: FormEventHandler<HTMLFormElement>
  code: string
  setCode: (code: string) => void
  joining: boolean
  error: string
  mediaStatus: 'idle' | 'checking' | 'ready' | 'denied'
  checkMedia: () => void
  active: number
  expanded: boolean
  toggleHistory: () => void
}

function RoomSketch() {
  return (
    <svg
      aria-hidden='true'
      className={s.sketch}
      viewBox='0 0 248 154'
      fill='none'
      stroke='#24174f'
      strokeWidth='2.6'
      strokeLinecap='round'
      strokeLinejoin='round'
    >
      <g transform='translate(28 19) rotate(-5 97 55)'>
        <rect x='6' y='7' width='184' height='116' rx='13' fill='#9875fa' />
        <rect width='184' height='116' rx='13' fill='#fff' />
        <path d='M1 22h181' />
        <path d='M13 11h.2M21 11h.2M29 11h.2' strokeWidth='4' />
        <rect x='10' y='31' width='78' height='75' rx='8' fill='#d2f6ee' />
        <rect x='96' y='31' width='78' height='75' rx='8' fill='#ffdfb6' />
        <path d='M21 106q3-24 28-24t28 24Z' fill='#8560f5' />
        <circle cx='49' cy='64' r='17' fill='#fff' />
        <path d='M108 106q3-24 27-24t27 24Z' fill='#ffd34c' />
        <circle cx='135' cy='64' r='17' fill='#fff' />
      </g>
      <g transform='translate(161 87) rotate(9)'>
        <rect width='66' height='47' rx='13' fill='#7046e7' />
        <path d='M15 16q0-3 3-3h15q3 0 3 3v15q0 3-3 3H18q-3 0-3-3ZM36 20l13-6v19l-13-6Z' fill='#fff' />
      </g>
      <path d='m210 18 5-11m2 19 14-9m-9 19 14-2M24 119l-13 9m15 1-4 10' stroke='#8152ef' strokeWidth='4' />
    </svg>
  )
}

export function CallLauncher(p: LauncherProps) {
  const c = useCopy()
  const room = useCallLabels()
  const t = useTranslations('videoZone')
  const id = useId()
  const style = useSearchParams().get('videoStyle')
  const variant = style === '1' || style === '3' ? style : '2'
  const [joiningByName, showJoin] = useState(false)
  const checking = p.mediaStatus === 'checking'
  const deviceLabel = checking ? t('cameraChecking') : c('mediaTest')
  const tools = (
    <div className={s.tools}>
      <button type='button' aria-expanded={p.expanded} onClick={p.toggleHistory}>
        <History size={17} />
        {variant === '2' ? c('history') : c('manage')}
        {p.active > 0 && <b aria-label={t('tabActive') + ' ' + p.active}>{p.active}</b>}
        <ChevronDown size={16} />
      </button>
      <button type='button' className={s.devices} aria-label={deviceLabel} disabled={checking} onClick={p.checkMedia}>
        {checking ? <LoaderCircle size={18} /> : <Mic size={18} />}
        <span>{deviceLabel}</span>
      </button>
    </div>
  )
  const create = (
    <button type='button' className={s.create} onClick={p.create} aria-label={c('call')}>
      <Video size={20} />
      {variant === '2' ? (
        <>
          <span>{c('createCall')}</span>
          <span>{c('createShort')}</span>
        </>
      ) : (
        c('call')
      )}
    </button>
  )
  const byName = (
    <form className={s.join} onSubmit={p.join}>
      <label htmlFor={id}>{c('joinName')}</label>
      <div>
        <input
          id={id}
          autoFocus={variant !== '3'}
          placeholder={room('name')}
          value={p.code}
          disabled={p.joining}
          onChange={(e) => p.setCode(e.target.value)}
        />
        <button type='submit' disabled={p.joining || !p.code.trim()}>
          {t('joinBtn')}
        </button>
      </div>
      {p.error && <p role='alert'>{p.error}</p>}
    </form>
  )
  const joinButton = (
    <button type='button' className={s.byName} aria-expanded={joiningByName} onClick={() => showJoin(!joiningByName)}>
      <Keyboard size={19} />
      {c('joinName')}
      <ChevronDown size={16} />
    </button>
  )
  return (
    <div data-video-style={variant} className={s.launcher}>
      {variant === '3' ? (
        <>
          <header>
            <h2>{c('video')}</h2>
            {tools}
          </header>
          <div className={s.split}>
            <div>
              {create}
              <p>{p.student ? room('hint') : c('desc')}</p>
            </div>
            {byName}
          </div>
        </>
      ) : (
        <>
          <div className={variant === '1' ? s.strip : s.banner}>
            {variant === '2' && <RoomSketch />}
            <div className={s.caption}>
              <h2>{c('video')}</h2>
              <p>{variant === '2' ? c(p.student ? 'joinHint' : 'inviteHint') : p.student ? c('code') : c('desc')}</p>
              {variant === '1' && tools}
            </div>
            <div className={s.actions}>
              {create}
              {joinButton}
            </div>
            {variant === '2' && tools}
          </div>
          {joiningByName && byName}
        </>
      )}
    </div>
  )
}
