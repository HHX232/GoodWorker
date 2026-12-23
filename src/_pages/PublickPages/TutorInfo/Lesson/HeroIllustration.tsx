import {useTranslations} from 'next-intl'
import {Hand, Mic, Video, X} from 'lucide-react'
import s from './Hero.module.scss'

function GeometrySheet() {
  return (
    <g transform="translate(330 328) rotate(-20) translate(-240 -242)">
      <rect width="480" height="485" fill="#aeff54" />
      <g fill="none" stroke="#151918" strokeWidth="4" transform="translate(0 6) scale(.83)" strokeLinecap="round" strokeLinejoin="round">
        {/* R = √(S / π) */}
        <path d="M25 93q7-29 7-38m-9 6c25-17 46 4 5 15 8-1 13 13 22 16m11-22 20-1m-21 12 19-1" />
        <path d="m89 71 8-3 6 30q9-35 19-69l58-2M159 43c-2-10-28 4-18 10s22 7 10 13c-10 4-21 0-16-3m-12 13 45-1M127 89q13-4 32-3m-20 3q-1 6-7 16m19-17q-9 24 3 15" />
        <g transform="translate(-20 -12)">
          <path d="M96 141c-68 0-81 97-17 108 72 14 100-102 12-109m7 55 43-32m-44 29a3 3 0 1 1-1 0" />
          <path strokeWidth="3.2" d="m101 174 3-17m-4 3c18-11 22 2 3 5l11 9" />
        </g>
      </g>
    </g>
  )
}

function LessonCall() {
  return (
    <g transform="translate(248 276)">
      <rect width="288" height="86" rx="26" fill="#102865" />
      {[Hand, Video, Mic, X].map((Icon, i) => (
        <g key={i} transform={`translate(${45 + i * 66} 43)`}>
          <circle r="27" fill={i === 3 ? '#ff4c49' : '#fff'} />
          <Icon x={-14} y={-14} size={28} strokeWidth={2} color={i === 3 ? '#fff' : '#15171b'} />
        </g>
      ))}
    </g>
  )
}

function DrawingTools() {
  return (
    <g transform="translate(442 427)">
      <defs>
        <linearGradient id="gw-pencil">
          <stop stopColor="#e38734" />
          <stop offset=".22" stopColor="#ffb82e" />
          <stop offset=".45" stopColor="#ffd04b" />
          <stop offset=".5" stopColor="#ffb62a" />
          <stop offset=".85" stopColor="#f89e23" />
          <stop offset="1" stopColor="#db7412" />
        </linearGradient>
        <linearGradient id="gw-marker">
          <stop stopColor="#ef5741" />
          <stop offset=".28" stopColor="#ff8576" />
          <stop offset=".52" stopColor="#ff6149" />
          <stop offset="1" stopColor="#cc362c" />
        </linearGradient>
        <linearGradient id="gw-steel">
          <stop stopColor="#a3abb8" />
          <stop offset=".3" stopColor="#fff" />
          <stop offset="1" stopColor="#afb6c2" />
        </linearGradient>
        <clipPath id="gw-tools">
          <rect width="232" height="82" rx="23" />
        </clipPath>
      </defs>
      <g clipPath="url(#gw-tools)">
        <rect width="232" height="82" fill="#fff" />
        <g transform="translate(23 6)">
          <path fill="#ffdeae" d="M0 33 11 2q1-3 2 0l11 31v6H0Z" />
          <path fill="#262531" d="M8 11 11 2q1-3 2 0l3 9Z" />
          <path fill="url(#gw-pencil)" d="M0 33q2-7 6 0 6-10 12 0 4-7 6 0v48H0Z" />
        </g>
        <g transform="translate(68 9)">
          <path fill="#f95141" d="M6 24V11L23 1v23Z" />
          <path fill="url(#gw-steel)" d="M4 19h21v13l4 5H0l4-5Z" />
          <rect y="36" width="29" height="48" rx="3" fill="url(#gw-marker)" />
          <path stroke="#ed4431" strokeWidth="2" d="M1 42h27m-27 4h27" />
        </g>
        <text x="115" y="54" fontSize="33" fill="#15171b" fontWeight="800" letterSpacing="-2">Aa</text>
        <g transform="translate(177 22) rotate(8 16 19)">
          <path d="M3 0H23l9 9v26q0 3-3 3H3q-3 0-3-3V3q0-3 3-3" fill="#f4c32e" />
          <path d="m23 0 9 9h-9Z" fill="#ef9219" />
          <path stroke="#a86811" strokeWidth="2" strokeLinecap="round" d="M7 16h18M7 22h18M7 28h12" />
        </g>
      </g>
    </g>
  )
}

function Pointer({teacher = false}: {teacher?: boolean}) {
  const t = useTranslations('tutorLesson')
  return (
    <g transform={teacher ? 'translate(216 441)' : 'translate(552 234)'}>
      <path fill="#111318" stroke="white" strokeLinejoin="round" strokeWidth="2.5"
        d="M1 2 33 18 19 21 13 35Z" />
      <rect x="23" y="27" width={teacher ? 142 : 112} height="46" fill="#111318" rx="14" />
      <text x={teacher ? 94 : 79} y="57" textAnchor="middle" fill="white" fontWeight="700" fontSize="21">
        {teacher ? t('teacher') : t('student')}
      </text>
    </g>
  )
}

export function HeroIllustration() {
  return (
    <svg className={s.illustration} viewBox="0 0 720 640" aria-hidden="true">
      <GeometrySheet />
      <rect x="193" y="53" width="480" height="485" transform="rotate(6 433 295)" fill="#087aff" />
      <g transform="translate(438 139)">
        <path fill="none" stroke="#aeff54" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"
          d="M5-27q-7-18-3-39 18 9 28 25m24-3q14-12 32-16 0 17-12 32" />
        <text y="28" fill="white" fontSize="55" fontWeight="800" letterSpacing="-2">ears</text>
        <text x="123" y="25" fill="white" fontSize="40" fontWeight="600">[ɪəz]</text>
      </g>
      <LessonCall />
      <Pointer />
      <Pointer teacher />
      <DrawingTools />
      <defs>
        <clipPath id="gw-student"><circle cx="247" cy="150" r="65" /></clipPath>
        <clipPath id="gw-teacher"><circle cx="349" cy="150" r="65" /></clipPath>
      </defs>
      <image href="/promo/tutor-faces.webp" width="260" height="260" x="182" y="85" clipPath="url(#gw-student)" />
      <image href="/promo/tutor-faces.webp" width="260" height="260" x="154" y="85" clipPath="url(#gw-teacher)" />
    </svg>
  )
}
