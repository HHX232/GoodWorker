import {
  ChevronDown,
  ChevronLeft,
  Clock3,
  Ellipsis,
  FileText,
  Folder,
  FolderOpen,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Mic,
  MicOff,
  MousePointer2,
  Pencil,
  Phone,
  Plus,
  Search,
  Settings,
  Share,
  Shapes,
  StickyNote,
  Type,
  Undo2,
  Video
} from 'lucide-react'
import s from './Comparison.module.scss'

const apps = [
  {
    id: 'zoom',
    x: 173,
    y: 309,
    angle: -13,
    icon: (
      <>
        <circle cx='48' cy='48' r='42' stroke='#d9e6ff' strokeWidth='3' fill='white' />
        <circle cx='48' cy='48' r='37' fill='#2b86ff' />
        <path fill='white' d='M21 35h27q9 0 9 9v17H30q-9 0-9-9zm39 8 13-9v28l-13-9z' />
      </>
    )
  },
  {
    id: 'meet',
    x: 305,
    y: 296,
    angle: 8,
    icon: (
      <>
        <path fill='#00832d' d='m52 47 34-26q6-4 6 3v48q0 7-6 3L52 49z' />
        <path fill='#00ac47' d='M70 34v28l16 13q6 4 6-3V24q0-7-6-3z' />
        <path fill='#ea4335' d='m5 32 19-19v19z' />
        <path fill='#ffba00' d='M24 13h39q7 0 7 7v14L51 48V32H24z' />
        <path fill='#2684fc' d='M5 32h19v33H5z' />
        <path fill='#0066da' d='M5 65h19v18H12q-7 0-7-7z' />
        <path fill='#00ac47' d='M24 65h27V48l19 14v14q0 7-7 7H24z' />
      </>
    )
  },
  {
    id: 'whatsapp',
    x: 437,
    y: 314,
    angle: 15,
    icon: (
      <>
        <path fill='#19cf5a' d='M10 88l6-21a39 39 0 1 1 15 15zm22-13a32 32 0 1 0-9-9l-3 12z' fillRule='evenodd' />
        <path fill='#19cf5a' d='M30 32q4-6 10-3l5 12-5 6q5 9 15 12l6-6 12 6q0 12-14 11-16-3-27-19-7-11-2-19' />
      </>
    )
  },
  {
    id: 'classroom',
    x: 83,
    y: 409,
    angle: 12,
    icon: (
      <>
        <rect fill='#ffb719' x='4' y='14' width='88' height='68' rx='6' />
        <path fill='#06aa65' d='M12 22h72v52H12z' />
        <g fill='#69dcab'>
          <circle cx='29' cy='46' r='6' />
          <circle cx='67' cy='46' r='6' />
          <path d='M17 62q1-16 24-6h14q23-10 24 6z' />
        </g>
        <g fill='white'>
          <circle cx='48' cy='40' r='9' />
          <path d='M31 62c0-16 34-16 34 0zm27 8h18v4H58z' />
        </g>
      </>
    )
  },
  {
    id: 'telegram',
    x: 219,
    y: 398,
    angle: -9,
    icon: (
      <>
        <circle cx='48' cy='48' r='40' fill='#22a6e9' />
        <path fill='white' d='M23 45 69 27q6-2 5 4l-8 36q-1 6-7 2L41 56q-3-2 1-6l18-15-26 17-11-3q-5-2 0-4' />
      </>
    )
  },
  {
    id: 'mail',
    x: 351,
    y: 406,
    angle: 13,
    icon: (
      <>
        <path stroke='#ea4335' strokeWidth='16' fill='none' strokeLinejoin='round' d='m12 26 36 27 36-27' />
        <path fill='#4285f4' d='M4 30v42q0 5 5 5h11V42z' />
        <path fill='#34a853' d='M92 30v42q0 5-5 5H76V42z' />
        <path fill='#bb001b' d='M4 30c0-9 5-16 16-8v20z' />
        <path fill='#fbbc04' d='M92 30c0-9-5-16-16-8v20z' />
      </>
    )
  },
  {
    id: 'folder',
    x: 483,
    y: 422,
    angle: -15,
    icon: (
      <>
        <path fill='#ffaf00' d='M7 24q0-6 6-6h20q3 0 6 4l5 5h38q6 0 6 6v39q0 5-6 5H13q-6 0-6-5z' />
        <path fill='#fff7d3' d='M12 31h71v31H12z' />
        <path fill='#ffce21' d='M7 39h85l-5 34q-1 5-7 5H13q-6 0-6-6z' />
      </>
    )
  },
  {
    id: 'disk',
    x: 151,
    y: 513,
    angle: 14,
    icon: (
      <>
        <ellipse transform='rotate(-21 48 53)' cx='48' cy='53' rx='45' ry='16' fill='#225af8' />
        <path d='M10 56C-5 32 34 20 47 31c25-18 46 0 42 10Q66 62 10 72z' fill='#4fc6ff' />
        <ellipse transform='rotate(-21 48 49)' cx='48' cy='49' rx='45' ry='10' fill='#2286fc' />
      </>
    )
  },
  {
    id: 'rutube',
    x: 285,
    y: 520,
    angle: -10,
    icon: (
      <>
        <rect fill='#151a24' x='8' y='8' width='80' height='80' rx='20' />
        <path
          fill='#fff'
          d='M25 71V29h32c21 0 22 28 3 29l14 13H59L46 58H36v13zm11-23h20c7 0 7-9 0-9H36z'
          fillRule='evenodd'
        />
        <circle cx='75' cy='21' r='10' fill='#ff1537' />
      </>
    )
  },
  {
    id: 'quizlet',
    x: 417,
    y: 520,
    angle: 11,
    icon: (
      <>
        <rect x='8' y='8' width='80' height='80' rx='18' fill='#4454ff' />
        <circle cx='47' cy='47' r='21' stroke='white' strokeWidth='9' fill='none' />
        <path fill='white' d='M47 52h12l17 22H64z' />
      </>
    )
  }
]

function AppCluster() {
  return (
    <svg className={s.diagram} viewBox='0 0 699 830' fill='none'>
      <path
        stroke='#216aff'
        strokeWidth='3'
        strokeLinecap='round'
        strokeDasharray='4 8'
        d='M147 265C470 239 704 301 603 390S213 245 85 383C-34 512 253 640 425 599S734 440 625 406C524 374 49 501 71 601S427 678 459 586C491 494 243 448 210 540S325 761 590 728'
      />
      {apps.map(({id, x, y, angle, icon}) => (
        <g key={id} transform={`translate(${x} ${y}) rotate(${angle} 60 60)`}>
          <rect className={s.tile} width='120' height='120' rx='27' fill='white' stroke='#d1dffd' strokeWidth='2' />
          <g transform='translate(12 12)'>{icon}</g>
        </g>
      ))}
    </svg>
  )
}

function BoardPreview() {
  return (
    <div className={`${s.preview} ${s.board}`}>
      <svg viewBox='0 0 412 258' fill='none'>
        <defs>
          <pattern id='comparison-grid' patternUnits='userSpaceOnUse' width='10' height='10'>
            <path d='M10 0H0V10' stroke='#dbe3f4' />
          </pattern>
        </defs>
        <rect width='412' height='258' fill='white' />
        <rect x='6' y='33' width='301' height='219' rx='12' fill='url(#comparison-grid)' />
        <rect width='412' height='30' fill='#195ae6' />
        <g color='white' fill='white'>
          <ChevronLeft x={10} y={8} size={14} />
          <text x='32' y='19' fontSize='11' fontWeight='800'>
            GoodWorker
          </text>
          <text x='122' y='18' fontSize='9'>
            Математика · 8 класс
          </text>
          <Clock3 x={260} y={10} size={10} />
          <text x='275' y='18' fontSize='9'>
            28:05
          </text>
          <Share x={331} y={9} size={12} />
          <Settings x={355} y={9} size={12} />
          <Ellipsis x={381} y={10} size={12} />
        </g>
        <g transform='translate(90 0)'>
          <path d='M102 157 205 67V157Z' stroke='#2869ff' strokeWidth='2' fill='#4088ff' fillOpacity='.08' />
          <path d='M195 157v-10h10M121 141q6 7 6 16' stroke='#2869ff' strokeWidth='2' />
          <g fontStyle='italic' fontSize='13' fontWeight='700' fill='#253761'>
            <text x='85' y='162'>
              A
            </text>
            <text x='201' y='59'>
              B
            </text>
            <text x='210' y='167'>
              C
            </text>
            <text x='139' y='103' transform='rotate(-40 139 103)'>
              10
            </text>
            <text x='212' y='115'>
              6
            </text>
            <text x='150' y='174'>
              x
            </text>
            <text x='139' y='202' fill='#2869ff'>
              x² = 10² − 6²
            </text>
          </g>
          <path d='M180 100l17 7-8 3-3 9z' fill='#ff527e' stroke='white' />
          <rect x='166' y='112' rx='5' width='40' height='13' fill='#ff527e' />
          <text x='172' y='121' fontSize='8' fill='white'>
            Ученик
          </text>
        </g>
        <rect x='10' y='51' width='24' height='161' rx='9' fill='white' stroke='#e2e9f0' />
        {[MousePointer2, Pencil, Type, Shapes, StickyNote, ImageIcon, Undo2].map((Icon, i) => (
          <Icon key={i} x={16} y={60 + i * 22} size={12} color='#203157' />
        ))}
        <rect x='315' y='38' width='89' height='177' rx='12' fill='#eef2ff' />
        <clipPath id='comparison-video'>
          <rect x='316' y='38' width='87' height='85' rx='10' />
          <rect x='316' y='129' width='87' height='85' rx='10' />
        </clipPath>
        <g clipPath='url(#comparison-video)'>
          <image href='/promo/tutor-faces.webp' x='316' y='-49' width='174' height='174' />
          <image href='/promo/tutor-faces.webp' x='229' y='42' width='174' height='174' clipPath='inset(50% 0 0 50%)' />
        </g>
        <MicOff x={386} y={96} size={12} color='white' />
        <Mic x={386} y={186} size={12} color='white' />
        {[Mic, Video, Phone].map((Icon, i) => (
          <g key={i} transform={`translate(${319 + i * 30} 221)`}>
            <circle cx='10' cy='10' r='12' fill={i === 2 ? '#ff4965' : '#e2eaff'} />
            <Icon x={4} y={4} size={12} color={i === 2 ? 'white' : '#145fff'} />
          </g>
        ))}
      </svg>
    </div>
  )
}

const folders = ['Мои файлы', 'Материалы', 'Домашние задания', 'Записи уроков', 'Общий доступ']
const files = [
  ['Геометрия', '12 апреля', Folder, '#ffc137'],
  ['Теорема Пифагора', '11 апреля', FileText, '#fe6677'],
  ['Чертёж к задаче № 5', '11 апреля', ImageIcon, '#8557e4'],
  ['Конспект занятия', '10 апреля', FileText, '#187fff'],
  ['Контрольная работа', '8 апреля', FileText, '#fe6677']
] as const

function FilesPreview() {
  return (
    <div className={`${s.preview} ${s.files}`}>
      <svg viewBox='0 0 412 258' fontSize='8' fill='#2a3446'>
        <rect width='412' height='258' fill='white' />
        <rect width='106' height='258' fill='#f4f7fe' />
        <text x='12' y='21' fontWeight='800' fill='#0e5fff' fontSize='12'>
          GoodWorker
        </text>
        <rect x='9' y='37' width='89' height='21' rx='6' fill='#2165fb' />
        <Plus size={12} x={22} y={42} color='white' />
        <text x='40' y='51' fontWeight='600' fill='white'>
          Создать
        </text>
        <rect x='6' y='70' width='94' height='21' rx='6' fill='#e1ecff' />
        {folders.map((name, i) => (
          <g key={name} transform={`translate(12 ${75 + i * 23})`} color={i === 0 ? '#1e61f8' : '#7d8ba7'}>
            <FolderOpen size={11} />
            <text x='16' y='9' fontSize='7.5' fontWeight='600'>
              {name}
            </text>
          </g>
        ))}
        <rect x='12' y='213' width='78' height='4' rx='2' fill='#e0e5f0' />
        <rect x='12' y='213' width='29' height='4' rx='2' fill='#2663ee' />
        <text x='12' y='232' fill='#6e7b97'>
          Занято 3,7 из 10 ГБ
        </text>
        <rect x='118' y='10' width='222' height='20' rx='10' fill='#f2f5fa' />
        <Search size={10} x={126} y={15} color='#65748d' />
        <text x='143' y='23' fill='#667592'>
          Поиск по файлам
        </text>
        <text x='119' y='53' fontSize='14' fontWeight='800'>
          Файлы ученика
        </text>
        <ChevronDown x={234} y={43} size={12} />
        <LayoutGrid x={362} y={43} size={12} />
        <List x={382} y={43} size={12} />
        <text x='120' y='74' fill='#6b7c95'>
          Название
        </text>
        <text x='283' y='74' fill='#6b7c95'>
          Обновлено
        </text>
        {files.map(([name, date, Icon, color], i) => (
          <g key={name} transform={`translate(118 ${82 + i * 31})`}>
            <path d='M0 0h278' stroke='#e9edf7' />
            <rect x='0' y='5' width='21' height='21' rx='6' fill={color} fillOpacity='.14' />
            <Icon x={4} y={9} size={13} color={color} />
            <text x='28' y='19' fontWeight='600'>
              {name}
            </text>
            <text x='165' y='19' fill='#65738e'>
              {date}
            </text>
            <Ellipsis size={13} x={259} y={9} />
          </g>
        ))}
      </svg>
    </div>
  )
}

function Workspace() {
  return (
    <>
      <svg className={s.diagram} viewBox='0 0 699 830' fill='none' stroke='white' strokeWidth='3' strokeLinecap='round'>
        <path d='M130 260H509V322M585 704H304V683' strokeDasharray='5 8' />
        <path d='m501 314 8 9 8-9M296 689l8-9 8 9' strokeLinejoin='round' />
      </svg>
      <BoardPreview />
      <FilesPreview />
      <div className={s.logo} />
    </>
  )
}

function People() {
  return (
    <>
      <div className={s.student}>Ученик</div>
      <div className={s.tutor}>Репетитор</div>
    </>
  )
}

export function Comparison() {
  return (
    <section id='compare' className={s.comparison}>
      <div className={s.inner}>
        <h2>Устали</h2>
        <p className={s.question}>
          вести переписку в мессенджерах, отправлять файлы через хранилища и искать удобное время для видеозвонков с
          учениками?
        </p>
        <div className={s.cards}>
          <div className={s.scattered}>
            <p className={s.caption}>
              <strong>Когда много сервисов —</strong>
              <br />
              вы и ученик теряете время
              <br />и информацию.
            </p>
            <div aria-hidden='true'>
              <AppCluster />
              <People />
            </div>
          </div>
          <div className={s.unified}>
            <p className={s.caption}>
              <strong>GoodWorker</strong> — один сервис
              <br />
              для всех задач репетитора
              <br />и ученика
            </p>
            <div aria-hidden='true'>
              <Workspace />
              <People />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
