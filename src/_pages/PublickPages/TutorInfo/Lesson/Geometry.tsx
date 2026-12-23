import {useTranslations} from 'next-intl'

const letters = {
  a: 'M21 9C17 -2 -2 15 2 25Q6 32 21 8Q13 37 26 22',
  b: 'M0 21Q20 -15 10 5C-10 48 28 22 22 13Q17 7 5 21',
  c: 'M22 10C22 -2 -1 13 2 23Q4 33 24 19',
  square: 'M0 6C5 -2 15 0 11 6L0 16L12 15'
}

export function Geometry() {
  const t = useTranslations('tutorLesson')
  return (
    <svg viewBox="0 0 380 344" fill="none" role="img" aria-label={t('triangle')}>
      <g stroke="#272931" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M76 58Q73 136 75 207Q178 205 287 208L75 55"/>
        <path d="M75 187L94 188L93 206" strokeWidth="2.5"/>
        <path d={letters.a} transform="translate(34 115)"/>
        <path d={letters.b} transform="translate(164 211)"/>
        <path d={letters.c} transform="translate(180 91)"/>
        <g transform="translate(76 275) rotate(-3)">
          <path d={letters.a}/>
          <path d={letters.square} transform="translate(27 -9)"/>
          <path d="M53 16L78 15M67 3L65 27"/>
          <path d={letters.b} transform="translate(95 0)"/>
          <path d={letters.square} transform="translate(122 -10)"/>
          <path d="M150 13L176 12M150 21L175 20"/>
          <path d={letters.c} transform="translate(193 0)"/>
          <path d={letters.square} transform="translate(222 -9)"/>
          <path d="M166 -16C77 -30 -40 -13 -27 20S266 64 260 1C257 -21 127 -26 71 -14" stroke="#0879ff"/>
        </g>
      </g>
    </svg>
  )
}
