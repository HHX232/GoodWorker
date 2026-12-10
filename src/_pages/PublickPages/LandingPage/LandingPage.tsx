/* eslint-disable react-hooks/refs */
'use client'
import { useThemeCtx } from '@/app/providers/ThemeContext'
import { useSession } from 'next-auth/react'
import { useLocale, useTranslations } from 'next-intl'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { slugify } from '@/shared/lib/slugify'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { useNearViewport } from '@/shared/hooks/useNearViewport'
import { angleArmsEqual, readThreeDZone, type AngleArm, type SnapRef, type ThreeDZone, type ZoneSelection } from '@/widgets/VideoRoom/CallWhiteboard/shapeGeometry'
import type { LineBinding } from '@/widgets/VideoRoom/CallWhiteboard/ShapeInteractionLayer'
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types'
import type { ExcalidrawImperativeAPI, Zoom } from '@excalidraw/excalidraw/types'
import s from './LandingPage.module.scss'
import TypingText from './TypingText'
import PromoVideo from './PromoVideo'
import { LecturePromo } from './LecturePromo/LecturePromo'
import { FilesPromo } from './FilesPromo/FilesPromo'
import { SECTION_ORDER, type Audience, type SectionId } from './audience'

const KnowledgeGlobe    = dynamic(() => import('./KnowledgeGlobe'),    { ssr: false })
const ThreeShape        = dynamic(() => import('./ThreeShape'),        { ssr: false })
const CourseFlow        = dynamic(() => import('./CourseFlow'),        { ssr: false })
const PdfParticleAnim   = dynamic(() => import('./PdfParticleAnim'),   { ssr: false })

// Same canvas + 3D-zone renderer the real call whiteboard uses (see
// src/widgets/VideoRoom/CallWhiteboard/CallWhiteboard.tsx), lazy-loaded the
// same way — no SSR, no bundle cost until this section scrolls into view.
const WbExcalidraw = dynamic(
  () => import('./LandingExcalidraw'),
  { ssr: false },
)
const WbThreeDZoneLayer = dynamic(
  () => import('@/widgets/VideoRoom/CallWhiteboard/ThreeDZoneLayer').then(m => ({ default: m.ThreeDZoneLayer })),
  { ssr: false },
)
const WbShapeInteractionLayer = dynamic(
  () => import('@/widgets/VideoRoom/CallWhiteboard/ShapeInteractionLayer').then(m => ({ default: m.ShapeInteractionLayer })),
  { ssr: false },
)
const WB_INITIAL_DATA = { appState: { viewBackgroundColor: 'transparent' } }
const WB_UI_OPTIONS = { canvasActions: { saveToActiveFile: false, loadScene: false, export: false as const, toggleTheme: false, changeViewBackgroundColor: false, clearCanvas: false } }

const RED = '#ED0606'

// ─── Teacher Appointment Bar ────────────────────────────────────
type AppointmentEvent = { id: string; title: string; date: string; startTime: string; studentName?: string }

function TeacherAppointmentBar() {
  const { data: session } = useSession()
  const t = useTranslations('LandingPage')
  const [nearest, setNearest] = useState<AppointmentEvent | null | 'loading'>('loading')

  useEffect(() => {
    if ((session?.user as { role?: string } | undefined)?.role !== 'TEACHER') { setNearest(null); return }
    fetch('/api/teacher/calendar')
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data?.events) { setNearest(null); return }
        const now = new Date()
        const upcoming = (data.events as AppointmentEvent[])
          .filter(e => new Date(`${e.date}T${e.startTime}`) > now)
          .sort((a, b) => +new Date(`${a.date}T${a.startTime}`) - +new Date(`${b.date}T${b.startTime}`))
        setNearest(upcoming[0] ?? null)
      })
      .catch(() => setNearest(null))
  }, [session])

  const role = (session?.user as { role?: string } | undefined)?.role
  if (role !== 'TEACHER' || nearest === null) return null

  if (nearest === 'loading') return (
    <div style={{ background: '#f5f0ff', borderBottom: '1px solid #e9e0ff', padding: '9px 24px', fontSize: 13, color: '#8c8c98' }}>
      {t('bar_loading')}
    </div>
  )

  const today = new Date(); today.setHours(0, 0, 0, 0)
  const evDate = new Date(nearest.date + 'T00:00:00')
  const diff = Math.round((evDate.getTime() - today.getTime()) / 86400000)
  const dateLabel = diff === 0 ? t('bar_today') : diff === 1 ? t('bar_tomorrow')
    : nearest.date.split('-').reverse().slice(0, 2).join('.')

  return (
    <div style={{
      background: '#f5f0ff', borderBottom: '1px solid #e9e0ff',
      padding: '9px 24px', display: 'flex', alignItems: 'center', gap: 10,
      fontSize: 13, color: '#0e0e12', flexWrap: 'wrap', position: 'sticky', top: 0, zIndex: 50,
    }}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#7c3aed" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>
      </svg>
      <span style={{ color: '#7c3aed', fontWeight: 600 }}>{t('bar_eyebrow')}:</span>
      <span>{dateLabel} {t('bar_at')} {nearest.startTime}</span>
      {nearest.studentName && <span style={{ color: '#8c8c98' }}>· {nearest.studentName}</span>}
      <span style={{ color: '#6b6b7a' }}>· {nearest.title}</span>
      <Link prefetch={false} href={`/calendar/${(session!.user as { id: string }).id}`} style={{
        marginLeft: 'auto', color: '#7c3aed', fontWeight: 600, fontSize: 12,
        textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap',
      }}>
        {t('bar_goto')}
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12h14M13 5l7 7-7 7"/>
        </svg>
      </Link>
    </div>
  )
}

// ─── Avatar ────────────────────────────────────────────────────
function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials = name.split(' ').map(p => p[0]).slice(0, 2).join('')
  const seed = name.charCodeAt(0) + (name.charCodeAt(1) || 0)
  const hueA = (seed * 37) % 360
  const hueB = (hueA + 60) % 360
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', flexShrink: 0,
      background: `linear-gradient(135deg, hsl(${hueA} 60% 62%), hsl(${hueB} 55% 42%))`,
      color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontWeight: 700, fontSize: size * 0.36, letterSpacing: '-0.02em',
    }}>{initials}</div>
  )
}

// ─── Hero stats (real data from DB) ────────────────────────────
function usePublicStats() {
  const [stats, setStats] = useState<{ students: number; teachers: number; courses: number; calls: number } | null>(null)
  useEffect(() => {
    fetch('/api/public/stats').then(r => r.ok ? r.json() : null).then(d => { if (d) setStats(d) }).catch(() => {})
  }, [])
  return stats
}

function fmtStat(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`
  return String(n)
}

// ─── Hero H1 dev editor (development only, never renders in production) ──
const H1_DEV_STORAGE_KEY = 'gw:heroH1Dev'
const H1_PRESETS: { label: string; main: string; hl: string }[] = [
  { label: 'Дуальная роль + бесплатно', main: 'Учить и учиться —', hl: 'в одном месте, бесплатно' },
  { label: 'Вариант пользователя А',    main: 'Получайте знания —', hl: 'рутину автоматизируем мы' },
  { label: 'Вариант пользователя Б',    main: 'Всё для урока —',    hl: 'бесплатно, в одном месте' },
  { label: 'Обе роли явно',             main: 'Давайте знания. Получайте знания.', hl: 'рутину берём на себя' },
]
const H1_PRESETS_NEUTRAL = [
  { label: 'Прогресс', main: 'Интерактивные занятия —', hl: 'быстрый прогресс в учебе' },
  { label: 'Комфорт', main: 'Занятия с комфортом —', hl: 'гарантия прогресса' },
  { label: 'Без рутины', main: 'Онлайн-занятия и прогресс —', hl: 'всё здесь, кроме рутины' },
  { label: 'Шаг за шагом', main: 'Занимайтесь в своём темпе.', hl: 'Следите за прогрессом' },
  { label: 'После урока', main: 'Практика на уроке.', hl: 'Конспект уже готов' },
  ...H1_PRESETS,
]
// варианты для ?isForStudent
const H1_PRESETS_STUDENT: typeof H1_PRESETS = [
  { label: 'Сейчас',                 main: 'Получайте знания —',        hl: 'рутину берём на себя' },
  { label: 'Только знания',          main: 'Получайте только знания —', hl: 'рутина на нас' },
  { label: 'Короче',                 main: 'Только знания —',           hl: 'рутина на нас' },
  { label: 'Учёба без отвлечений',   main: 'Вы получаете знания —',     hl: 'мы забираем рутину' },
  { label: 'Результат',              main: 'Высокие результаты —',      hl: 'без лишней рутины' },
  { label: 'Цель',                   main: 'Идите к своей цели —',      hl: 'рутину берём на себя' },
  { label: 'ЦТ, как в ролике',       main: 'Ваша цель — 90+ на ЦТ.',    hl: 'Остальное — на нас' },
  { label: 'Фокус',                  main: 'Думайте об учёбе —',        hl: 'остальное сделаем мы' },
]

function HeroH1DevTab({ main, hl, presets = H1_PRESETS, onChange, onReset }: {
  main: string; hl: string
  presets?: typeof H1_PRESETS
  onChange: (main: string, hl: string) => void
  onReset: () => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <div style={{
      // выше значка dev-инструментов Next в том же углу
      position: 'fixed', left: 12, bottom: 64, zIndex: 999,
      fontFamily: 'ui-monospace, monospace', fontSize: 12,
    }}>
      {open ? (
        <div style={{
          width: 300, background: '#1a1a1f', color: '#e8e8ef', borderRadius: 10,
          border: '1px solid #33333c', boxShadow: '0 12px 32px -8px rgba(0,0,0,0.5)',
          padding: 12, maxHeight: 'calc(100vh - 80px)', overflowY: 'auto',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontWeight: 700, color: '#ffd23e' }}>DEV · H1 editor</span>
            <button onClick={() => setOpen(false)} style={{
              background: 'none', border: 'none', color: '#8c8c98', cursor: 'pointer', fontSize: 14,
            }}>×</button>
          </div>

          <label style={{ display: 'block', color: '#8c8c98', marginBottom: 3 }}>Основной текст</label>
          <input
            value={main}
            onChange={e => onChange(e.target.value, hl)}
            style={{
              width: '100%', background: '#0e0e12', color: '#e8e8ef', border: '1px solid #33333c',
              borderRadius: 6, padding: '6px 8px', marginBottom: 8, fontSize: 12, fontFamily: 'inherit',
            }}
          />

          <label style={{ display: 'block', color: '#8c8c98', marginBottom: 3 }}>Акцент (красный)</label>
          <input
            value={hl}
            onChange={e => onChange(main, e.target.value)}
            style={{
              width: '100%', background: '#0e0e12', color: RED, border: '1px solid #33333c',
              borderRadius: 6, padding: '6px 8px', marginBottom: 10, fontSize: 12, fontFamily: 'inherit',
            }}
          />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 10 }}>
            {presets.map(p => (
              <button
                key={p.label}
                onClick={() => onChange(p.main, p.hl)}
                style={{
                  textAlign: 'left', background: '#23232b', border: '1px solid #33333c', borderRadius: 6,
                  padding: '6px 8px', color: '#e8e8ef', cursor: 'pointer', fontSize: 11.5, fontFamily: 'inherit',
                }}
              >
                <div style={{ color: '#8c8c98', fontSize: 10, marginBottom: 1 }}>{p.label}</div>
                {p.main} <span style={{ color: RED }}>{p.hl}</span>
              </button>
            ))}
          </div>

          <button onClick={onReset} style={{
            width: '100%', background: 'none', border: '1px solid #33333c', borderRadius: 6,
            padding: '6px 8px', color: '#8c8c98', cursor: 'pointer', fontSize: 11.5, fontFamily: 'inherit',
          }}>Сбросить к оригиналу</button>
        </div>
      ) : (
        <button onClick={() => setOpen(true)} style={{
          background: '#1a1a1f', color: '#ffd23e', border: '1px solid #33333c', borderRadius: 8,
          padding: '7px 10px', cursor: 'pointer', fontSize: 11.5, fontFamily: 'inherit', fontWeight: 600,
          boxShadow: '0 8px 20px -6px rgba(0,0,0,0.4)',
        }}>DEV · H1</button>
      )}
    </div>
  )
}

// ─── Hero ───────────────────────────────────────────────────────
function HeroSection({ audience }: { audience: Audience | null }) {
  const t = useTranslations('LandingPage')
  // newUser и «без параметра» — исходные тексты hero_*, teacher/student — hero_teacher_* / hero_student_*
  const hk = (name: string) => t(`hero_${audience === 'teacher' || audience === 'student' ? `${audience}_` : ''}${name}` as Parameters<typeof t>[0])
  const { data: session } = useSession()
  const user = session?.user as { name?: string; role?: string } | undefined
  const stats = usePublicStats()
  // WebGL scene still mounts and runs its render loop even while hidden by
  // .hero_globe's CSS — skip it outright on mobile instead of just hiding it.
  const isDesktop = useMediaQuery('(min-width: 861px)')

  const [h1Override, setH1Override] = useState<{ main: string; hl: string } | null>(null)
  // правка заголовка из dev-панели хранится отдельно для каждой аудитории, иначе перебивает заголовок из квери
  const devKey = audience ? `${H1_DEV_STORAGE_KEY}:${audience}` : H1_DEV_STORAGE_KEY
  useEffect(() => {
    if (process.env.NODE_ENV !== 'development') return
    try {
      const saved = localStorage.getItem(devKey)
      setH1Override(saved ? JSON.parse(saved) : null)
    } catch {}
  }, [devKey])

  const h1Main = h1Override?.main ?? hk('h1')
  const h1Hl = h1Override?.hl ?? hk('h1_hl')

  return (
    <div className={s.hero}>
      {process.env.NODE_ENV === 'development' && (
        <HeroH1DevTab
          main={h1Main}
          hl={h1Hl}
          presets={audience === 'student' ? H1_PRESETS_STUDENT : audience === 'teacher' ? H1_PRESETS : H1_PRESETS_NEUTRAL}
          onChange={(main, hl) => {
            setH1Override({ main, hl })
            try { localStorage.setItem(devKey, JSON.stringify({ main, hl })) } catch {}
          }}
          onReset={() => {
            setH1Override(null)
            try { localStorage.removeItem(devKey) } catch {}
          }}
        />
      )}

      <div className={s.hero_left}>
        {user && (
          <div className={s.hero_greeting}>
            <span className={s.hero_greeting_name}>{t('hero_greeting_prefix')}{user.name}</span>
            {/* TODO сделать реальным кол-вом */}
            {/* <span className={s.hero_greeting_sub}> {t('hero_today')}</span> */}
          </div>
        )}

        <h1 className={s.hero_h1}>
          {h1Main}{' '}
          <span style={{ color: RED }}>{h1Hl.replace(/ в учебе$/, '')}</span>
          {h1Hl.endsWith(' в учебе') && ' в учебе'}
        </h1>

        <div className={s.hero_typing}>
          <TypingText
            phrases={[hk('phrase1'), hk('phrase2'), hk('phrase3'), hk('phrase4')]}
            accent={RED}
          />
        </div>

        <p className={s.hero_desc}>{hk('desc')}</p>

        <div className={s.hero_stats}>
          <StatItem n={stats ? fmtStat(stats.calls) : '…'} label={t('stat_calls')} first />
          <StatItem n={stats ? fmtStat(stats.students) : '…'} label={t('stat_students')} />
          <StatItem n={stats ? fmtStat(stats.teachers) : '…'} label={t('stat_teachers')} href="/teachers" />
          <StatItem n={stats ? fmtStat(stats.courses) : '…'} label={t('stat_courses')} href="/workflows-list" />
        </div>

        <div className={s.hero_cta}>
          {audience === 'teacher' ? (
            <>
              <Link prefetch={false} href="/teacher-profile" className={s.btn_dark}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                {t('btn_start_lesson')}
              </Link>
              <Link prefetch={false} href="/calendar" className={s.btn_outline}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
                </svg>
                {t('hero_teacher_btn_calendar')}
              </Link>
            </>
          ) : audience === 'student' ? (
            <>
              <Link prefetch={false} href="/teachers" className={`${s.btn_dark} ${s.btn_dark_bordered}`}>
                {t('hero_student_btn_teacher')}
              </Link>
              <Link prefetch={false} href="/workflows-list" className={s.btn_outline}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H12v18H6.5A2.5 2.5 0 0 0 4 22.5z" /><path d="M12 2h5.5A2.5 2.5 0 0 1 20 4.5v16a2.5 2.5 0 0 0-2.5-2.5H12z" />
                </svg>
                {t('hero_student_btn_course')}
              </Link>
            </>
          ) : user?.role === 'TEACHER' || user?.role === 'ADMIN' ? (
            <>
              <Link prefetch={false} href="/teacher-profile" className={s.btn_dark}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                {t('btn_start_lesson')}
              </Link>
              <Link prefetch={false} href="/create-road-map" className={s.btn_outline}>
                {t('btn_create_course')} <span>+</span>
              </Link>
            </>
          ) : !user && audience === 'newUser' ? (
            <>
              <Link prefetch={false} href="/register" className={`${s.btn_dark} ${s.btn_dark_bordered}`}>
                {t('btn_register')}
              </Link>
              <Link prefetch={false} href="/teachers" className={s.btn_outline}>
                {t('btn_find_teacher')}
              </Link>
            </>
          ) : (
            <>
              <Link prefetch={false} href="/teachers" className={`${s.btn_dark} ${s.btn_dark_bordered}`}>
                {t('btn_find_teacher')}
              </Link>
              <Link prefetch={false} href="/workflows-list?maxPrice=0" className={s.btn_outline}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H12v18H6.5A2.5 2.5 0 0 0 4 22.5z" /><path d="M12 2h5.5A2.5 2.5 0 0 1 20 4.5v16a2.5 2.5 0 0 0-2.5-2.5H12z" />
                </svg>
                {t('btn_find_free_course')}
              </Link>
            </>
          )}
        </div>
      </div>

      <div className={s.hero_globe}>
        {isDesktop && <KnowledgeGlobe />}
      </div>
    </div>
  )
}

function StatItem({ n, label, first, href }: { n: string; label: string; first?: boolean; href?: string }) {
  return (
    <div className={`${s.stat_item} ${first ? '' : s.stat_item_sep}`}>
      {href
        ? <Link prefetch={false} href={href} className={s.stat_n_link}>{n}</Link>
        : <div className={s.stat_n}>{n}</div>}
      <div className={s.stat_label}>{label}</div>
    </div>
  )
}

// ─── Video Section ──────────────────────────────────────────────

function TranscriptModal({ onClose }: { onClose: () => void }) {
  const t = useTranslations('LandingPage')
  const { isDark } = useThemeCtx()

  const teacherName = t('vid_teacher_name')
  const s1 = t('vid_student1')
  const s2 = t('vid_student2')
  const TRANSCRIPT = [
    { role: 'teacher', name: teacherName, time: '00:03', text: t('vid_tr1') },
    { role: 'teacher', name: teacherName, time: '00:12', text: t('vid_tr2') },
    { role: 'student', name: s1,          time: '00:28', text: t('vid_tr3') },
    { role: 'teacher', name: teacherName, time: '00:35', text: t('vid_tr4') },
    { role: 'student', name: s2,          time: '00:51', text: t('vid_tr5') },
    { role: 'teacher', name: teacherName, time: '00:58', text: t('vid_tr6') },
    { role: 'student', name: s1,          time: '01:14', text: t('vid_tr7') },
    { role: 'teacher', name: teacherName, time: '01:20', text: t('vid_tr8') },
  ]

  return (
    <div
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(14,14,18,0.55)', backdropFilter: 'blur(4px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '20px',
      }}
    >
      <div style={{
        background: isDark ? '#1a1c24' : '#fff', borderRadius: 20, width: '100%', maxWidth: 540,
        maxHeight: '82vh', display: 'flex', flexDirection: 'column',
        boxShadow: '0 24px 60px -12px rgba(0,0,0,0.28)',
        overflow: 'hidden',
      }}>
        {/* Header */}
        <div style={{
          padding: '18px 22px', borderBottom: `1px solid ${isDark ? 'rgba(255,255,255,0.07)' : '#ececf2'}`,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexShrink: 0,
        }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: isDark ? '#e8eaf0' : '#0e0e12' }}>{t('transcript_title')}</div>
            <div style={{ fontSize: 12, color: '#8c8c98', marginTop: 2 }}>{t('transcript_sub')}</div>
          </div>
          <button onClick={onClose} style={{
            width: 32, height: 32, borderRadius: 8, border: `1px solid ${isDark ? 'rgba(255,255,255,0.1)' : '#ececf2'}`,
            background: isDark ? '#23263a' : '#f5f5f8', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8c8c98" strokeWidth="2.5" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12"/>
            </svg>
          </button>
        </div>

        {/* Messages */}
        <div style={{ overflowY: 'auto', padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          {TRANSCRIPT.map((entry, i) => {
            const isTeacher = entry.role === 'teacher'
            return (
              <div key={i} style={{
                display: 'flex', gap: 10,
                flexDirection: isTeacher ? 'row' : 'row-reverse',
                alignItems: 'flex-start',
              }}>
                {/* Avatar circle */}
                <div style={{
                  width: 32, height: 32, borderRadius: '50%', flexShrink: 0,
                  background: isTeacher
                    ? 'linear-gradient(135deg, #7c3aed, #a855f7)'
                    : 'linear-gradient(135deg, #0ea5e9, #38bdf8)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#fff', fontSize: 11, fontWeight: 700,
                }}>
                  {entry.name.split(' ').map(w => w[0]).join('').slice(0, 2)}
                </div>

                {/* Bubble */}
                <div style={{ maxWidth: '76%' }}>
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4,
                    flexDirection: isTeacher ? 'row' : 'row-reverse',
                  }}>
                    <span style={{ fontSize: 11.5, fontWeight: 600, color: isDark ? '#e8eaf0' : '#0e0e12' }}>{entry.name}</span>
                    <span style={{ fontSize: 10, color: '#b0b0bc' }}>{entry.time}</span>
                    {isTeacher && (
                      <span style={{
                        fontSize: 9, fontWeight: 600, letterSpacing: '0.05em',
                        background: '#f0ebff', color: '#7c3aed',
                        padding: '1px 6px', borderRadius: 4,
                      }}>{t('transcript_teacher')}</span>
                    )}
                  </div>
                  <div style={{
                    background: isTeacher
                      ? (isDark ? 'rgba(124,58,237,0.15)' : '#f8f6ff')
                      : (isDark ? 'rgba(14,165,233,0.1)' : '#f0f9ff'),
                    border: `1px solid ${isTeacher
                      ? (isDark ? 'rgba(124,58,237,0.3)' : '#e9e0ff')
                      : (isDark ? 'rgba(14,165,233,0.2)' : '#bae6fd')}`,
                    borderRadius: isTeacher ? '4px 14px 14px 14px' : '14px 4px 14px 14px',
                    padding: '9px 13px',
                    fontSize: 13.5, lineHeight: 1.5, color: isDark ? (isTeacher ? '#d8c8ff' : '#c7e8ff') : '#1a1a2e',
                    fontFamily: entry.text.includes('=>') ? 'JetBrains Mono, monospace' : 'inherit',
                  }}>{entry.text}</div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// Whiteboard preview — 3D wireframe figures + formulas + quick-formula chip
// Same ink colors the real CallWhiteboard uses for edge highlights (see
// shapeGeometry.ts INK_PALETTE), minus black/white/gray which don't read on
// an already-white board.
const WB_INK = ['#e03131', '#2f9e44', '#1971c2', '#f08c00', '#9c36b5']

// Generic drag-within-container position, same physics as DraggableTile below.
function useDragXY(initial: { x: number; y: number }, boardRef: React.RefObject<HTMLDivElement | null>, size: { w: number; h: number }) {
  const [pos, setPos] = useState(initial)
  const drag = useRef<{ ox: number; oy: number; px: number; py: number } | null>(null)

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    e.stopPropagation()
    drag.current = { ox: e.clientX, oy: e.clientY, px: pos.x, py: pos.y }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }, [pos])

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!drag.current) return
    const board = boardRef.current
    const maxX = board ? board.clientWidth - size.w : 9999
    const maxY = board ? board.clientHeight - size.h : 9999
    setPos({
      x: Math.max(0, Math.min(maxX, drag.current.px + (e.clientX - drag.current.ox))),
      y: Math.max(0, Math.min(maxY, drag.current.py + (e.clientY - drag.current.oy))),
    })
  }, [boardRef, size.w, size.h])

  const onPointerUp = useCallback(() => { drag.current = null }, [])

  return { pos, onPointerDown, onPointerMove, onPointerUp }
}

// A landing-page preview of the *real* whiteboard: same Excalidraw canvas,
// same ThreeDZoneLayer and ShapeInteractionLayer the live call uses (all
// lazy-loaded, same as CallWhiteboard.tsx does it), minus the AI-formula/
// templates toolbar — nothing here calls a paid or auth-gated endpoint.
// Zone drag/rotate/resize (ThreeDZoneLayer's own `interactive`) is always
// on; construction-line mode is a toggle button (same "📐 Построения"
// on/off pattern as the real toolbar) because its full-board capture div
// would otherwise sit above every sibling in this box's shared stacking
// context — the pyramid drag handles AND the unrelated transcript button —
// and swallow every click for as long as it stayed mounted.
// Identity for a vertex mark is the (armA, armB) pair, not an id — same
// lookup CallWhiteboard.tsx uses (see its own copy of this function).
function findVertexMarkIndex(marks: ThreeDZone['vertexMarks'], armA: AngleArm, armB: AngleArm): number {
  return (marks ?? []).findIndex(m => (angleArmsEqual(m.armA, armA) && angleArmsEqual(m.armB, armB))
    || (angleArmsEqual(m.armA, armB) && angleArmsEqual(m.armB, armA)))
}

const WB_ZONE_SEEDS: { x: number; y: number; w: number; h: number; primitive: 'pyramid' }[] = [
  // Kept clear of the top-left teacher-name badge (~x14-180,y14-36) — the
  // zone's move handle renders 12px outside its own top-left corner, so
  // seeding the zone right at that corner put the handle right under the
  // badge, unreachable.
  { x: 150, y: 55, w: 140, h: 140, primitive: 'pyramid' },
]

function WhiteboardTile({ style }: { style?: React.CSSProperties }) {
  const t = useTranslations('LandingPage')
  const [drawMode, setDrawMode] = useState(false)
  const boardRef = useRef<HTMLDivElement>(null)
  const apiRef = useRef<ExcalidrawImperativeAPI | null>(null)
  const seededRef = useRef(false)
  const edgeCountsRef = useRef<Record<string, number>>({})
  const [sceneElements, setSceneElements] = useState<readonly ExcalidrawElement[]>([])
  const [viewTransform, setViewTransform] = useState({ scrollX: 0, scrollY: 0, zoom: { value: 1 } as Zoom, offsetLeft: 0, offsetTop: 0 })

  // Excalidraw computes offsetLeft/offsetTop from ITS OWN container's DOM
  // rect, but only re-measures on ITS OWN resize (ResizeObserver) — never on
  // an ancestor's scroll. The real CallWhiteboard lives in a fixed,
  // non-scrolling call layout where that never came up; this preview sits
  // in a page the visitor scrolls past. A first attempt computed
  // offsetLeft/offsetTop independently here (via boardRef's own
  // getBoundingClientRect), which kept the live drag *preview* visually
  // right (self-consistent with itself) but committed the final element at
  // whatever position EXCALIDRAW's own still-stale internal offset placed
  // it at — a second, independent copy of the same number can drift from
  // the original by exactly enough to look right while dragging and land
  // wrong on release. `api.refresh()` is Excalidraw's own public method for
  // this: it re-measures its container and updates its OWN appState, so
  // there is only ever one number, not two that can disagree.
  const syncOffset = useCallback(() => {
    const api = apiRef.current
    if (!api) return
    api.refresh()
    const appState = api.getAppState()
    setViewTransform(v => (v.offsetLeft === appState.offsetLeft && v.offsetTop === appState.offsetTop
      ? v
      : { ...v, offsetLeft: appState.offsetLeft, offsetTop: appState.offsetTop }))
  }, [])

  useEffect(() => {
    window.addEventListener('scroll', syncOffset, true)
    window.addEventListener('resize', syncOffset)
    return () => {
      window.removeEventListener('scroll', syncOffset, true)
      window.removeEventListener('resize', syncOffset)
    }
  }, [syncOffset])

  const handleApi = useCallback((api: ExcalidrawImperativeAPI) => {
    apiRef.current = api
    const appState = api.getAppState()
    setViewTransform(v => ({ ...v, scrollX: appState.scrollX, scrollY: appState.scrollY, zoom: appState.zoom, offsetLeft: appState.offsetLeft, offsetTop: appState.offsetTop }))
    // Deferred a tick: api.refresh() (inside syncOffset) calls setState on
    // Excalidraw's own App component, which isn't done mounting yet at the
    // exact moment this ref callback fires (same "not yet mounted" React
    // warning as calling setActiveTool synchronously here would cause).
    requestAnimationFrame(syncOffset)
    if (seededRef.current) return
    seededRef.current = true
    // Reads apiRef.current (not the `api` param) once the import resolves —
    // React 18 Strict Mode's dev-only mount→unmount→remount can hand this
    // callback a first `api` instance that's discarded before this promise
    // settles, so closing over that stale `api` would seed a scene nobody
    // renders. The ref always points at whichever instance is live now.
    Promise.all([import('@excalidraw/excalidraw'), import('@/widgets/VideoRoom/CallWhiteboard/threeDRender')]).then(([{ convertToExcalidrawElements }, { buildGeometry, buildEdgeTopology }]) => {
      const live = apiRef.current
      if (!live) return
      const zoneEls = convertToExcalidrawElements(WB_ZONE_SEEDS.map(seed => ({
        type: 'rectangle' as const,
        x: seed.x, y: seed.y, width: seed.w, height: seed.h,
        strokeColor: '#94a3b8', backgroundColor: 'transparent', strokeStyle: 'dashed' as const, roughness: 0,
        // Locked so Excalidraw's own native selection/resize handles never
        // appear on it — this rectangle is only ever moved/resized/rotated
        // through ThreeDZoneCanvas's own move/resize buttons and rotate-drag,
        // and fighting over two separate resize mechanisms on the same
        // element was silently discarding whichever one lost.
        locked: true,
        customData: { threeDZone: { primitive: seed.primitive, rotationX: 0.45, rotationY: 0.6, rotationZ: 0, scale: 1, color: '#1e1e1e' } },
      })))
      zoneEls.forEach((el, i) => {
        const seed = WB_ZONE_SEEDS[i]
        const geometry = buildGeometry(seed.primitive, 0, false)
        edgeCountsRef.current[el.id] = buildEdgeTopology(geometry).length
      })
      live.updateScene({ elements: [...live.getSceneElements(), ...zoneEls] })
    })
  }, [])

  const handleChange = useCallback((els: readonly ExcalidrawElement[]) => setSceneElements(els), [])
  const handleScrollChange = useCallback((scrollX: number, scrollY: number, zoom: Zoom) => {
    setViewTransform(v => ({ ...v, scrollX, scrollY, zoom }))
  }, [])


  // Every ThreeDZoneLayer edit callback (rotate, recolor, label, vertex
  // marks, construction-line edits) is "read the zone off its element,
  // patch one field, write it back" — same shape as CallWhiteboard's own
  // handlers, so it's centralized here once instead of repeated 9 times.
  // mutateElement() mutates the element object in place and bumps its
  // version, but doesn't itself push a new `elements` array reference back
  // into this component's onChange — nothing here ever touches Excalidraw's
  // own canvas (every gesture is routed through custom overlay buttons/divs
  // instead), so there's no other event left to make it notice the version
  // bump and flush. Re-handing it its own scene as a fresh array reference
  // forces that flush immediately instead of waiting for some unrelated
  // interaction to trigger it incidentally.
  const notifyChange = useCallback(() => {
    apiRef.current?.updateScene({ elements: [...apiRef.current.getSceneElements()] })
  }, [])

  // Reads `el`/the current zone AFTER the import resolves, not before —
  // ThreeDZoneCanvas fires more than one of these in the same tick (e.g.
  // picking a color both calls onEdgeColorChange AND, via its own setPicker
  // closing right after, onSelectionChange(null)). Both calls schedule an
  // `import()` microtask; reading `zone` synchronously up front captures it
  // pre-mutation for BOTH, so whichever one's callback runs second spreads
  // that stale snapshot and silently overwrites what the first one just
  // wrote (clicking a swatch looked like it did nothing — the color write
  // landed, then the trailing deselect erased it). Re-reading inside the
  // callback means each one starts from whatever the previous one already
  // committed, same as CallWhiteboard's own handlers do it.
  const updateZone = useCallback((zoneElementId: string, updater: (zone: ThreeDZone) => ThreeDZone) => {
    if (!apiRef.current) return
    import('@excalidraw/excalidraw').then(({ mutateElement }) => {
      const api = apiRef.current
      const el = api?.getSceneElements().find(e => e.id === zoneElementId)
      const zone = el && readThreeDZone(el)
      if (!api || !el || !zone) return
      mutateElement(el, { customData: { threeDZone: updater(zone) } })
      notifyChange()
    })
  }, [notifyChange])

  const handleRotationCommit = useCallback((zoneElementId: string, rotationX: number, rotationY: number, rotationZ: number) => {
    updateZone(zoneElementId, zone => ({ ...zone, rotationX, rotationY, rotationZ }))
  }, [updateZone])

  const handleEdgeColorChange = useCallback((zoneElementId: string, edgeIndex: number, color: string) => {
    updateZone(zoneElementId, zone => ({ ...zone, edgeColors: { ...zone.edgeColors, [edgeIndex]: color } }))
  }, [updateZone])

  const handleEdgeLabelChange = useCallback((zoneElementId: string, edgeIndex: number, text: string) => {
    updateZone(zoneElementId, zone => {
      const edgeLabels = { ...zone.edgeLabels }
      if (text) edgeLabels[edgeIndex] = text
      else delete edgeLabels[edgeIndex]
      return { ...zone, edgeLabels }
    })
  }, [updateZone])

  const handleVertexMarkUpsert = useCallback((zoneElementId: string, armA: AngleArm, armB: AngleArm, color: string) => {
    updateZone(zoneElementId, zone => {
      const marks = [...(zone.vertexMarks ?? [])]
      const idx = findVertexMarkIndex(marks, armA, armB)
      if (idx === -1) marks.push({ id: crypto.randomUUID(), armA, armB, color })
      else marks[idx] = { ...marks[idx], color }
      return { ...zone, vertexMarks: marks }
    })
  }, [updateZone])

  const handleVertexMarkLabelChange = useCallback((zoneElementId: string, armA: AngleArm, armB: AngleArm, text: string) => {
    updateZone(zoneElementId, zone => {
      const marks = [...(zone.vertexMarks ?? [])]
      const idx = findVertexMarkIndex(marks, armA, armB)
      if (idx === -1) marks.push({ id: crypto.randomUUID(), armA, armB, color: zone.color, label: text || undefined })
      else marks[idx] = { ...marks[idx], label: text || undefined }
      return { ...zone, vertexMarks: marks }
    })
  }, [updateZone])

  const handleVertexMarkDelete = useCallback((zoneElementId: string, armA: AngleArm, armB: AngleArm) => {
    updateZone(zoneElementId, zone => {
      const idx = findVertexMarkIndex(zone.vertexMarks, armA, armB)
      if (idx === -1) return zone
      const marks = [...(zone.vertexMarks ?? [])]
      marks.splice(idx, 1)
      return { ...zone, vertexMarks: marks }
    })
  }, [updateZone])

  const handleLineColorChange = useCallback((zoneElementId: string, lineId: string, color: string) => {
    updateZone(zoneElementId, zone => ({ ...zone, constructionLines: (zone.constructionLines ?? []).map(line => (line.id === lineId ? { ...line, color } : line)) }))
  }, [updateZone])

  const handleLineLabelChange = useCallback((zoneElementId: string, lineId: string, text: string) => {
    updateZone(zoneElementId, zone => ({ ...zone, constructionLines: (zone.constructionLines ?? []).map(line => (line.id === lineId ? { ...line, label: text || undefined } : line)) }))
  }, [updateZone])

  const handleLineDelete = useCallback((zoneElementId: string, lineId: string) => {
    updateZone(zoneElementId, zone => ({ ...zone, constructionLines: (zone.constructionLines ?? []).filter(line => line.id !== lineId) }))
  }, [updateZone])

  const handleSelectionChange = useCallback((zoneElementId: string, target: ZoneSelection | null) => {
    updateZone(zoneElementId, zone => ((zone.selection ?? null) === target ? zone : { ...zone, selection: target }))
  }, [updateZone])

  const handleSelectZone = useCallback((zoneElementId: string) => {
    apiRef.current?.updateScene({ appState: { selectedElementIds: { [zoneElementId]: true } } })
  }, [])

  const handleMoveZoneTo = useCallback((zoneElementId: string, x: number, y: number) => {
    const api = apiRef.current
    const el = api?.getSceneElements().find(e => e.id === zoneElementId)
    if (!api || !el) return
    import('@excalidraw/excalidraw').then(({ mutateElement }) => {
      mutateElement(el, { x, y })
      notifyChange()
    })
  }, [notifyChange])

  const handleResizeZoneTo = useCallback((zoneElementId: string, width: number, height: number) => {
    const api = apiRef.current
    const el = api?.getSceneElements().find(e => e.id === zoneElementId)
    if (!api || !el) return
    import('@excalidraw/excalidraw').then(({ mutateElement }) => {
      mutateElement(el, { width, height })
      notifyChange()
    })
  }, [notifyChange])

  // Same construction-line insert flow as CallWhiteboard's handleInsertZoneLine
  // — both ends snapped inside the same shape, so it's stored on that zone's
  // own customData and rendered by ThreeDZoneCanvas, not as a separate
  // Excalidraw element.
  const handleInsertZoneLine = useCallback((zoneElementId: string, startRef: SnapRef, endRef: SnapRef) => {
    updateZone(zoneElementId, zone => ({ ...zone, constructionLines: [...(zone.constructionLines ?? []), { id: crypto.randomUUID(), startRef, endRef, color: zone.color }] }))
  }, [updateZone])

  // A construction line that isn't fully inside one shape (free end, or
  // spans two zones) — a plain Excalidraw line, same as CallWhiteboard's
  // handleInsertLine.
  const handleInsertLine = useCallback((line: { x1: number; y1: number; x2: number; y2: number; startBinding: LineBinding | null; endBinding: LineBinding | null }) => {
    const api = apiRef.current
    if (!api) return
    const dx = line.x2 - line.x1
    const dy = line.y2 - line.y1
    import('@excalidraw/excalidraw').then(({ convertToExcalidrawElements }) => {
      const [lineElement] = convertToExcalidrawElements([{
        type: 'line', x: line.x1, y: line.y1, width: Math.abs(dx), height: Math.abs(dy), points: [[0, 0], [dx, dy]], roughness: 0,
        ...(line.startBinding || line.endBinding ? { customData: { boundTo: { start: line.startBinding, end: line.endBinding } } } : {}),
      }])
      api.updateScene({ elements: [...api.getSceneElements(), lineElement] })
    })
  }, [])

  // Periodically bolds/colors one edge of one shape — the exact same
  // customData.threeDZone.edgeColors mechanism a teacher's manual edge
  // recolor writes in the real CallWhiteboard (handleZoneEdgeColorChange).
  useEffect(() => {
    const id = setInterval(() => {
      const ids = Object.keys(edgeCountsRef.current)
      if (ids.length === 0) return
      const elementId = ids[Math.floor(Math.random() * ids.length)]
      const edgeCount = edgeCountsRef.current[elementId]
      if (!edgeCount) return
      const edgeIdx = Math.floor(Math.random() * edgeCount)
      const color = WB_INK[Math.floor(Math.random() * WB_INK.length)]
      updateZone(elementId, zone => ({ ...zone, edgeColors: { ...zone.edgeColors, [edgeIdx]: color } }))
    }, 1000)
    return () => clearInterval(id)
  }, [updateZone])

  const f1 = useDragXY({ x: 18, y: 130 },  boardRef, { w: 96,  h: 28 })
  const f2 = useDragXY({ x: 18, y: 166 },  boardRef, { w: 110, h: 22 })

  return (
    <div
      ref={boardRef}
      style={{
        position: 'relative', overflow: 'hidden', zIndex: 0,
        border: '1px solid #ecebf1',
        background: 'radial-gradient(circle at 1px 1px, #e5e5ec 1px, transparent 0) 0 0 / 22px 22px #fff',
        ...style,
      }}
    >
      <div className={s.wb_canvas}>
        <WbExcalidraw
          excalidrawAPI={handleApi}
          onChange={handleChange}
          onScrollChange={handleScrollChange}
          initialData={WB_INITIAL_DATA}
          theme="light"
          viewModeEnabled={false}
          isCollaborating={false}
          UIOptions={WB_UI_OPTIONS}
        />
        <WbThreeDZoneLayer
          elements={sceneElements}
          viewTransform={viewTransform}
          interactive={!drawMode}
          angleMode={false}
          onRotationCommit={handleRotationCommit}
          onEdgeColorChange={handleEdgeColorChange}
          onEdgeLabelChange={handleEdgeLabelChange}
          onVertexMarkUpsert={handleVertexMarkUpsert}
          onVertexMarkLabelChange={handleVertexMarkLabelChange}
          onVertexMarkDelete={handleVertexMarkDelete}
          onLineColorChange={handleLineColorChange}
          onLineLabelChange={handleLineLabelChange}
          onLineDelete={handleLineDelete}
          onSelectionChange={handleSelectionChange}
          onSelectZone={handleSelectZone}
          onMoveZoneTo={handleMoveZoneTo}
          onResizeZoneTo={handleResizeZoneTo}
        />
        {drawMode && (
          <WbShapeInteractionLayer
            elements={sceneElements}
            viewTransform={viewTransform}
            constructionMode
            onInsertLine={handleInsertLine}
            onInsertZoneLine={handleInsertZoneLine}
          />
        )}
      </div>

      <button
        type="button"
        onClick={() => setDrawMode(v => !v)}
        style={{
          position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)', zIndex: 5,
          display: 'flex', alignItems: 'center', gap: 6,
          padding: '7px 12px', borderRadius: 10, border: '1px solid',
          borderColor: drawMode ? 'transparent' : '#e2e2ea',
          background: drawMode ? 'linear-gradient(135deg, #534AB7 0%, #7C3AED 100%)' : '#fff',
          color: drawMode ? '#fff' : '#4a4a58',
          fontSize: 11.5, fontWeight: 700, cursor: 'pointer',
          boxShadow: drawMode ? '0 8px 20px -8px rgba(124,58,237,0.6)' : '0 2px 8px -2px rgba(0,0,0,0.12)',
        }}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m3 21 4.5-1L19.5 8A2.12 2.12 0 1 0 16.5 5L4.5 17 3 21z" /><path d="m15 6 3 3" />
        </svg>
        {t('video_wb_draw_btn')}
      </button>

      <div
        {...{ onPointerDown: f1.onPointerDown, onPointerMove: f1.onPointerMove, onPointerUp: f1.onPointerUp, onPointerCancel: f1.onPointerUp }}
        style={{
          position: 'absolute', left: f1.pos.x, top: f1.pos.y, cursor: 'grab', touchAction: 'none', userSelect: 'none', zIndex: 2,
          fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 18, color: '#1f1f26',
        }}
      >a² + b² = c²</div>
      <div
        {...{ onPointerDown: f2.onPointerDown, onPointerMove: f2.onPointerMove, onPointerUp: f2.onPointerUp, onPointerCancel: f2.onPointerUp }}
        style={{
          position: 'absolute', left: f2.pos.x, top: f2.pos.y, cursor: 'grab', touchAction: 'none', userSelect: 'none', zIndex: 2,
          fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 14, color: '#1f1f26',
        }}
      >V = 1/3 · S · h</div>
    </div>
  )
}

// Draggable mini tile — starts at (right, top), switches to absolute left/top on first drag
function DraggableTile({ name, hue, muted, initRight, initTop, wrapRef }: {
  name: string; hue: number; muted?: boolean
  initRight: number; initTop: number
  wrapRef: React.RefObject<HTMLDivElement | null>
}) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  const drag = useRef<{ ox: number; oy: number; px: number; py: number } | null>(null)
  const W = 110, H = 82

  const onDown = useCallback((e: React.PointerEvent) => {
    e.stopPropagation()
    let startX = pos?.x ?? 0
    const startY = pos?.y ?? initTop
    if (pos === null && wrapRef.current) {
      startX = wrapRef.current.clientWidth - initRight - W
    }
    drag.current = { ox: e.clientX, oy: e.clientY, px: startX, py: startY }
    setPos({ x: startX, y: startY })
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }, [pos, initRight, initTop, wrapRef])

  const onMove = useCallback((e: React.PointerEvent) => {
    if (!drag.current) return
    const wrap = wrapRef.current
    const maxX = wrap ? wrap.clientWidth  - W : 9999
    const maxY = wrap ? wrap.clientHeight - H : 9999
    setPos({
      x: Math.max(0, Math.min(maxX, drag.current.px + (e.clientX - drag.current.ox))),
      y: Math.max(0, Math.min(maxY, drag.current.py + (e.clientY - drag.current.oy))),
    })
  }, [wrapRef])

  const onUp = useCallback(() => { drag.current = null }, [])

  const initials = name.split(' ').map(w => w[0]).slice(0, 2).join('')
  const posStyle: React.CSSProperties = pos
    ? { left: pos.x, top: pos.y }
    : { right: initRight, top: initTop }

  return (
    <div
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      style={{
        position: 'absolute', ...posStyle,
        width: W, height: H, borderRadius: 14, overflow: 'hidden', cursor: 'grab',
        background: `linear-gradient(150deg, hsl(${hue} 55% 30%), hsl(${hue + 30} 60% 18%))`,
        outline: '2px solid rgba(255,255,255,0.9)',
        boxShadow: '0 8px 24px -8px rgba(0,0,0,0.5)',
        userSelect: 'none', touchAction: 'none', zIndex: 10,
      }}
    >
      <div style={{
        position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: 'rgba(255,255,255,0.92)', fontWeight: 800, fontSize: 26, letterSpacing: '-0.02em',
      }}>{initials}</div>
      <div style={{
        position: 'absolute', left: 0, right: 0, bottom: 0, height: '46%',
        background: 'linear-gradient(to top, rgba(0,0,0,0.45), transparent)',
      }} />
      <div style={{
        position: 'absolute', left: 8, bottom: 7,
        display: 'flex', alignItems: 'center', gap: 6, color: '#fff',
      }}>
        <span style={{
          width: 13, height: 13, borderRadius: 4,
          background: muted ? 'rgba(255,255,255,0.18)' : RED,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <svg width="8" height="8" viewBox="0 0 24 24" fill="#fff">
            {muted
              ? <path d="M19 11a7 7 0 0 1-14 0m7 7v3m-4 0h8M12 1a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3 3 3 0 0 1-3-3V4a3 3 0 0 1 3-3z" />
              : <path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11h-2z" />}
          </svg>
        </span>
        <span style={{ fontSize: 11.5, fontWeight: 600, textShadow: '0 1px 3px rgba(0,0,0,0.4)' }}>{name}</span>
      </div>
    </div>
  )
}

function VideoSection() {
  const t = useTranslations('LandingPage')
  const [sectionRef, near] = useNearViewport<HTMLDivElement>('0px', 0.25)
  const wrapRef = useRef<HTMLDivElement>(null)
  const [subIdx, setSubIdx] = useState(0)
  const [subVis, setSubVis] = useState(true)
  const [showTranscript, setShowTranscript] = useState(false)

  const teacherName  = t('vid_teacher_name')
  const teacherAbbr  = t('vid_teacher_abbr')
  const teacherShort = t('vid_teacher_short')
  const student1     = t('vid_student1')
  const student2     = t('vid_student2')

  const VIDEO_SUBS = [
    { speaker: teacherShort, text: t('vid_sub1') },
    { speaker: student1,     text: t('vid_sub2') },
    { speaker: teacherShort, text: t('vid_sub3') },
    { speaker: student2,     text: t('vid_sub4') },
    { speaker: teacherShort, text: t('vid_sub5') },
    { speaker: student1,     text: t('vid_sub6') },
  ]

  const barMeta = useMemo(() =>
    Array.from({ length: 28 }, (_, i) => ({
      delay: `${(i * 0.045 + Math.sin(i * 0.9) * 0.08).toFixed(3)}s`,
      dur:   `${(0.42 + Math.sin(i * 0.7) * 0.12).toFixed(3)}s`,
    }))
  , [])

  useEffect(() => {
    if (!near) return
    const id = setInterval(() => {
      setSubVis(false)
      setTimeout(() => { setSubIdx(i => (i + 1) % VIDEO_SUBS.length); setSubVis(true) }, 280)
    }, 3600)
    return () => clearInterval(id)
  }, [near])

  const cur = VIDEO_SUBS[subIdx]

  return (
    <>
      <div ref={sectionRef} className={s.section_grid}>
        <div ref={wrapRef} className={s.video_wrap}>
          {near
            ? <WhiteboardTile style={{ aspectRatio: '16/10', width: '100%', borderRadius: 22 }} />
            : <div className={s.whiteboard_placeholder} aria-hidden="true" />}

          {/* Top-left: teacher name badge */}
          <div className={s.rec_badge}>
            <div style={{
              width: 26, height: 26, borderRadius: '50%',
              background: 'linear-gradient(135deg, hsl(258 55% 30%), hsl(288 60% 18%))',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#fff', fontSize: 10, fontWeight: 700, flexShrink: 0,
            }}>{teacherAbbr}</div>
            {teacherName}
          </div>

          {/* Top-right: REC */}
          <div style={{
            position: 'absolute', top: 14, right: 14,
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '5px 10px', borderRadius: 999,
            background: 'rgba(14,14,18,0.55)', backdropFilter: 'blur(6px)',
            color: '#fff', fontSize: 11, fontWeight: 600,
          }}>
            <span className={s.pulse_dot} style={{ background: RED }} />
            REC
          </div>

          {/* Waveform + subtitles — bottom-left overlay */}
          <div style={{
            position: 'absolute', left: 0, right: 0, bottom: 0,
            background: 'linear-gradient(to top, rgba(14,14,18,0.72) 60%, transparent)',
            borderRadius: '0 0 22px 22px',
            padding: '28px 14px 14px',
            pointerEvents: 'none',
          }}>
            {/* Audio waveform bars */}
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2.5, height: 28, marginBottom: 8 }}>
              {barMeta.map((b, i) => (
                <div key={i} style={{
                  flex: 1, background: 'rgba(255,255,255,0.72)', borderRadius: 2,
                  transformOrigin: 'bottom',
                  animation: `wave_bar ${b.dur} ease-in-out ${b.delay} infinite alternate`,
                }} />
              ))}
            </div>

            {/* Subtitle */}
            <div style={{
              display: 'flex', alignItems: 'flex-start', gap: 6,
              maxWidth: '50%',
              opacity: subVis ? 1 : 0,
              transition: 'opacity 0.28s ease',
            }}>
              <span style={{
                fontSize: 10, fontWeight: 700, color: '#a78bfa',
                background: 'rgba(124,58,237,0.25)', padding: '1px 6px',
                borderRadius: 4, whiteSpace: 'nowrap', marginTop: 1,
                flexShrink: 0,
              }}>{cur.speaker}</span>
              <span style={{
                fontSize: 12.5, color: 'rgba(255,255,255,0.92)',
                lineHeight: 1.45, textShadow: '0 1px 3px rgba(0,0,0,0.4)',
              }}>{cur.text}</span>
            </div>
          </div>

          {/* Bottom-right: Просмотреть конспект */}
          <button
            onClick={() => setShowTranscript(true)}
            style={{
              position: 'absolute', bottom: 14, right: 14,
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '7px 12px', borderRadius: 10,
              background: 'rgba(255,255,255,0.14)', backdropFilter: 'blur(8px)',
              border: '1px solid rgba(255,255,255,0.22)',
              color: '#fff', fontSize: 12, fontWeight: 600,
              cursor: 'pointer', pointerEvents: 'all',
            }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>
            </svg>
            {t('video_btn_notes')}
          </button>

          {/* Draggable participant tiles */}
          <DraggableTile name={student1} hue={210} muted initRight={14} initTop={14}  wrapRef={wrapRef} />
          <DraggableTile name={student2} hue={12}        initRight={14} initTop={108} wrapRef={wrapRef} />
        </div>

        <div>
          <div className={s.eyebrow}>{t('video_eyebrow')}</div>
          <h2 className={s.section_h2}>
            {t('video_h2')} <span style={{ color: RED }}>{t('video_h2_hl')}</span> {t('video_h2_after')}
          </h2>
          <p className={s.section_text}>{t('video_desc1')}</p>
          <p className={s.section_text} style={{ marginTop: 16 }}>
            <mark className={s.hl}>{t('video_hl')}</mark>{' '}
            {t('video_desc2')}
          </p>
          <div className={s.check_list}>
            {([
              [t('video_c1'), t('video_c1s')],
              [t('video_c2'), t('video_c2s')],
              [t('video_c3'), t('video_c3s')],
              [t('video_c4'), t('video_c4s')],
            ] as [string, string][]).map(([title, sub]) => (
              <div key={title} className={s.check_item}>
                <span className={s.check_icon}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
                </span>
                <div>
                  <div className={s.check_title}>{title}</div>
                  <div className={s.check_sub}>{sub}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {showTranscript && <TranscriptModal onClose={() => setShowTranscript(false)} />}
    </>
  )
}

// ─── Course Section ─────────────────────────────────────────────
function CourseSection() {
  const t = useTranslations('LandingPage')
  const [previewRef, near] = useNearViewport<HTMLDivElement>()
  return (
    <div className={s.section_grid} style={{ direction: 'ltr' }}>
      <div ref={previewRef} className={s.course_preview}>
        {near && <CourseFlow />}
      </div>
      <div>
        <div className={s.eyebrow}>{t('course_eyebrow')}</div>
        <h2 className={s.section_h2}>
          {t('course_h2')} <span style={{ color: RED }}>{t('course_h2_hl')}</span>
        </h2>
        <p className={s.section_text}>{t('course_desc1')}</p>
        <p className={s.section_text} style={{ marginTop: 16 }}>
          <mark className={s.hl}>{t('course_hl')}</mark>{' '}
          {t('course_desc2')}
        </p>
      </div>
    </div>
  )
}


// ─── Calendar Section ───────────────────────────────────────────
function CalendarSection() {
  const t = useTranslations('LandingPage')
  return (
    <div className={s.section_grid_rev}>
      <div>
        <div className={s.eyebrow}>{t('cal_eyebrow')}</div>
        <h2 className={s.section_h2}>
          {t('cal_h2')} <span style={{ color: RED }}>{t('cal_h2_hl')}</span>
        </h2>
        <p className={s.section_text}>{t('cal_desc1')}</p>
        <p className={s.section_text} style={{ marginTop: 16 }}>
          <mark className={s.hl}>{t('cal_hl')}</mark>{' '}
          {t('cal_desc2')}
        </p>
        <p className={s.section_text} style={{ marginTop: 16 }}>
          <span className={s.badge_accent} style={{ marginRight: 8 }}>{t('cal_new_badge')}</span>
          {t('cal_new_text')}
        </p>
      </div>
      <div>
        <CalendarMockup />
      </div>
    </div>
  )
}

// ─── Interactive Calendar Mockup ───────────────────────────────
const PALETTE = [
  { color: '#ede9fe', border: '#a78bfa', text: '#5b21b6' },
  { color: '#e0f2fe', border: '#7dd3fc', text: '#0c4a6e' },
  { color: '#d1fae5', border: '#6ee7b7', text: '#065f46' },
  { color: '#fef3c7', border: '#fcd34d', text: '#78350f' },
  { color: '#fce7f3', border: '#f9a8d4', text: '#831843' },
  { color: '#fee2e2', border: '#fca5a5', text: '#7f1d1d' },
]
const STEP_PX = 34   // px per hour slot

interface CalEvent {
  id: number; day: number; top: number; h: number
  label: string; color: string; border: string; text: string
}

let nextId = 10

function CalendarMockup() {
  const t = useTranslations('LandingPage')
  const days  = [t('cal_mon'), t('cal_tue'), t('cal_wed'), t('cal_thu'), t('cal_fri'), t('cal_sat'), t('cal_sun')]
  const dates = [25, 26, 27, 28, 29, 30, 31]
  const TIMES = ['9:00', '10:00', '11:00', '12:00', '13:00', '14:00']
  const NEW_LABELS = [
    t('cal_ev1'), t('cal_ev2'), t('cal_ev3'), t('cal_ev4'), t('cal_ev5'), t('cal_ev6'), t('cal_ev7'),
  ]

  const [events, setEvents] = useState<CalEvent[]>([
    { id: 1, day: 1, top: 28,  h: 32, label: t('cal_ev_a'), ...PALETTE[0] },
    { id: 2, day: 1, top: 74,  h: 32, label: t('cal_ev_b'), ...PALETTE[1] },
    { id: 3, day: 2, top: 62,  h: 32, label: t('cal_ev_c'), ...PALETTE[4] },
    { id: 4, day: 3, top: 96,  h: 32, label: t('cal_ev_d'), ...PALETTE[2] },
    { id: 5, day: 5, top: 46,  h: 32, label: t('cal_ev_e'), ...PALETTE[3] },
  ])

  const dragRef = useRef<{
    id: number; startY: number; startTop: number; startDay: number
    colWidth: number; startX: number
  } | null>(null)

  const gridRef = useRef<HTMLDivElement>(null)

  // Create event by clicking on empty body area
  const handleBodyClick = useCallback((dayIdx: number, e: React.MouseEvent<HTMLDivElement>) => {
    // Ignore if we just finished a drag
    if (dragRef.current) return
    const rect = e.currentTarget.getBoundingClientRect()
    const relY = e.clientY - rect.top
    const pal  = PALETTE[nextId % PALETTE.length]
    const label = NEW_LABELS[nextId % NEW_LABELS.length]
    const top   = Math.round(relY / STEP_PX) * STEP_PX
    setEvents(prev => [...prev, { id: nextId++, day: dayIdx, top, h: 32, label, ...pal }])
  }, [])

  // Start dragging
  const startDrag = useCallback((id: number, e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation()
    const ev = events.find(x => x.id === id)
    if (!ev) return
    const colWidth = gridRef.current ? gridRef.current.clientWidth / 7 : 60
    dragRef.current = { id, startY: e.clientY, startTop: ev.top, startDay: ev.day, colWidth, startX: e.clientX }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }, [events])

  const onDragMove = useCallback((e: React.PointerEvent) => {
    if (!dragRef.current) return
    const { id, startY, startTop, startDay, colWidth, startX } = dragRef.current
    const dy  = e.clientY - startY
    const dx  = e.clientX - startX
    const newTop = Math.max(0, Math.round((startTop + dy) / STEP_PX) * STEP_PX)
    const dayDelta = Math.round(dx / colWidth)
    const newDay  = Math.max(0, Math.min(6, startDay + dayDelta))
    setEvents(prev => prev.map(ev =>
      ev.id === id ? { ...ev, top: newTop, day: newDay } : ev
    ))
  }, [])

  const onDragEnd = useCallback(() => { dragRef.current = null }, [])

  const addRandom = useCallback(() => {
    const pal  = PALETTE[nextId % PALETTE.length]
    const label = NEW_LABELS[nextId % NEW_LABELS.length]
    const day  = Math.floor(Math.random() * 7)
    const top  = Math.round(Math.random() * 5) * STEP_PX + 14
    setEvents(prev => [...prev, { id: nextId++, day, top, h: 32, label, ...pal }])
  }, [])

  return (
    <div className={s.cal_mockup} onPointerMove={onDragMove} onPointerUp={onDragEnd} onPointerCancel={onDragEnd}>
      <div className={s.cal_header}>
        <span className={s.cal_month}>{t('cal_month')} ▾</span>
        <button className={s.btn_red_sm} onClick={addRandom}>{t('cal_add')}</button>
      </div>

      <div className={s.cal_grid}>
        <div className={s.cal_time_col}>
          {TIMES.map(h => (
            <div key={h} className={s.cal_time_label}>{h}</div>
          ))}
        </div>
        <div ref={gridRef} className={s.cal_days}>
          {days.map((d, i) => (
            <div key={d} className={s.cal_day_col}>
              <div className={s.cal_day_head}>
                <span className={s.cal_dow}>{d}</span>
                <span className={`${s.cal_date} ${i === 1 ? s.today : ''}`}>{dates[i]}</span>
              </div>
              <div
                className={s.cal_day_body}
                onClick={e => handleBodyClick(i, e)}
                style={{ cursor: 'crosshair' }}
              >
                {/* Grid lines */}
                {TIMES.map((_, hi) => (
                  <div key={hi} style={{
                    position: 'absolute', left: 0, right: 0,
                    top: hi * STEP_PX + (STEP_PX / 2),
                    borderTop: '1px dashed #f0f0f4',
                    pointerEvents: 'none',
                  }} />
                ))}

                {events.filter(ev => ev.day === i).map(ev => (
                  <div
                    key={ev.id}
                    className={s.cal_event}
                    onPointerDown={e => startDrag(ev.id, e)}
                    style={{
                      top: ev.top, height: ev.h,
                      background: ev.color, borderLeft: `3px solid ${ev.border}`, color: ev.text,
                      cursor: 'grab', userSelect: 'none', touchAction: 'none',
                      transition: dragRef.current?.id === ev.id ? 'none' : 'top 0.12s, left 0.12s',
                    }}
                  >
                    {ev.label}
                  </div>
                ))}

                {i === 1 && <div className={s.now_line}><span className={s.now_dot} /></div>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ─── Teachers Block ─────────────────────────────────────────────
interface ApiTeacher {
  id: string; name: string; nameTransliterated: string | null; avatarUrl: string | null
  isVip: boolean; languages: string[]
  categories: { category: { id: string; slug: string; translations: { langCode: string; name: string }[] } }[]
  _count: { posts: number; students: number }
  trend?: number[]
  newStudents30d?: number
}

function nameHue(name: string) {
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) & 0xffffff
  return h % 360
}

// Real weekly student-count history (see /api/teachers, sort=score): `trend[i]`
// is the cumulative student total at the end of week i, so the line only ever
// rises when students actually joined — a flat line means no growth, honestly.
function Sparkline({ trend, delta }: { trend: number[]; delta: number }) {
  const [hover, setHover] = useState<number | null>(null)
  const data = trend.length ? trend : [0]
  const min = Math.min(...data), max = Math.max(...data), span = max - min || 1
  const w = 80, h = 28
  const pts = data.map((v, i) => [
    data.length > 1 ? (i / (data.length - 1)) * w : w,
    h - 4 - ((v - min) / span) * (h - 8),
  ])
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
  const last = pts[pts.length - 1]

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <svg
        width={w} height={h} viewBox={`0 0 ${w} ${h}`}
        style={{ overflow: 'visible' }}
        onMouseLeave={() => setHover(null)}
      >
        <path d={d} fill="none" stroke={RED} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        {pts.map((p, i) => (
          <circle
            key={i}
            cx={p[0]} cy={p[1]}
            r={hover === i ? 3.4 : 7}
            fill={hover === i ? RED : 'transparent'}
            onMouseEnter={() => setHover(i)}
            style={{ cursor: 'pointer' }}
          >
            <title>{`${weeksAgoLabel(data.length - 1 - i)}: ${data[i]}`}</title>
          </circle>
        ))}
        {hover === null && <circle cx={last[0]} cy={last[1]} r="2.4" fill={RED} style={{ pointerEvents: 'none' }} />}
      </svg>
      <span style={{
        color: hover !== null ? '#6b6b76' : (delta > 0 ? RED : '#b4b4be'),
        fontSize: 12, fontWeight: 600, minWidth: 26, textAlign: 'right',
      }}>
        {hover !== null ? data[hover].toLocaleString() : (delta > 0 ? `+${delta}` : '0')}
      </span>
    </span>
  )
}

function weeksAgoLabel(weeksAgo: number) {
  if (weeksAgo === 0) return 'Сейчас'
  return `${weeksAgo} нед. назад`
}

function TeachersBlock() {
  const t = useTranslations('LandingPage')
  const [sectionRef, near] = useNearViewport<HTMLDivElement>()
  const locale = useLocale()
  const [teachers, setTeachers] = useState<ApiTeacher[]>([])
  const [teacherTotal, setTeacherTotal] = useState<number | null>(null)

  useEffect(() => {
    if (!near) return
    fetch('/api/teachers?limit=7&page=1&sort=score')
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (d?.teachers?.length) setTeachers(d.teachers)
        if (typeof d?.pagination?.total === 'number') setTeacherTotal(d.pagination.total)
      })
      .catch(() => {})
  }, [near])

  const displayName = (tc: ApiTeacher) =>
    locale !== 'ru' && tc.nameTransliterated ? tc.nameTransliterated : tc.name

  const teacherSpec = (tc: ApiTeacher) =>
    tc.categories
      .map(c => {
        const tr = c.category.translations.find(x => x.langCode === locale) ?? c.category.translations[0]
        return tr?.name ?? c.category.slug
      })
      .slice(0, 3).join(' · ')

  const podium = teachers.slice(0, 3)
  const tableRows = teachers.slice(3, 7)

  const podiumOrder = [1, 0, 2]

  return (
    <div ref={sectionRef}>
      <div className={s.teachers_head}>
        <div>
          <h2 className={s.section_h2} style={{ marginBottom: 6 }}>
            {t('teachers_h2')} <span style={{ color: RED }}>{t('teachers_h2_hl')}</span>
          </h2>
          <div className={s.teachers_sub}>
            {t('teachers_sub')} · {new Date().toLocaleString(
              locale === 'ru' ? 'ru-RU' : locale === 'zh' ? 'zh-CN' : locale === 'hi' ? 'hi-IN' : 'en-US',
              { month: 'long', year: 'numeric' }
            )}
          </div>
        </div>
        <Link prefetch={false} href="/teachers" className={s.link_red}>
          {teacherTotal !== null ? t('teachers_all_count', { count: teacherTotal }) : t('teachers_all')}
        </Link>
      </div>

      {teachers.length === 0 ? (
        <div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#b4b4be' }}>
          {t('bar_loading')}
        </div>
      ) : (
        <div className={s.teachers_grid}>
          <div className={s.podium}>
            {podiumOrder.map((idx, pos) => {
              const rank = [2, 1, 3][pos]
              const teacher = podium[idx]
              if (!teacher) return null
              const hue = nameHue(teacher.name)
              return (
                <div key={teacher.id} className={s.podium_col}>
                  {rank === 1 && (
                    <svg width="28" height="20" viewBox="0 0 24 24" fill={RED} style={{ marginBottom: 6 }}>
                      <path d="M3 7l4 4 5-7 5 7 4-4v11H3z" />
                    </svg>
                  )}
                  <Link prefetch={false} href={`/users/${teacher.id}`} style={{ textDecoration: 'none' }}>
                    <div className={s.podium_avatar} style={{
                      width: rank === 1 ? 88 : 72, height: rank === 1 ? 88 : 72,
                      background: teacher.avatarUrl
                        ? `url(${teacher.avatarUrl}) center/cover`
                        : `linear-gradient(140deg, hsl(${hue} 60% 62%), hsl(${(hue + 35) % 360} 62% 42%))`,
                      boxShadow: rank === 1 ? `0 0 0 3px ${RED}, 0 0 0 6px #fff` : 'none',
                    }}>
                      {!teacher.avatarUrl && displayName(teacher).split(' ').map(w => w[0]).slice(0, 2).join('')}
                      <span className={s.rank_badge} style={{ background: rank === 1 ? RED : '#0e0e12' }}>{rank}</span>
                    </div>
                  </Link>
                  <div className={s.podium_name}>{displayName(teacher)}</div>
                  <div className={s.podium_spec}>{teacherSpec(teacher)}</div>
                  <div className={s.podium_stats}>
                    <span>{teacher._count.students}</span>
                  </div>
                  <div className={s.podium_base} style={{
                    height: rank === 1 ? 56 : rank === 2 ? 38 : 26,
                    borderTop: `3px solid ${rank === 1 ? RED : '#d8d8e0'}`,
                    background: rank === 1 ? `rgba(237,6,6,0.08)` : '#f1f1f5',
                  }} />
                </div>
              )
            })}
          </div>

          <div className={s.teachers_table_wrap}>
            <div className={s.teachers_table}>
              <div className={s.table_head}>
                <span>{t('table_teacher')}</span><span>{t('table_spec')}</span>
                <span>{t('table_students')}</span>
                <span style={{ textAlign: 'right' }}>{t('table_dynamics')}</span>
              </div>
              {tableRows.map((row, i) => (
                <div key={row.id} className={s.table_row} style={{ borderBottom: i < tableRows.length - 1 ? '1px solid #f3f3f7' : 'none' }}>
                  <span className={s.table_teacher}>
                    <span className={s.table_n}>{i + 4}</span>
                    {row.avatarUrl
                      ? <img loading="lazy" src={row.avatarUrl} alt={displayName(row)} style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover' }} />
                      : <Avatar name={displayName(row)} size={34} />
                    }
                    <Link prefetch={false} href={`/users/${row.id}`} className={s.table_tname}>{displayName(row)}</Link>
                  </span>
                  <span className={s.table_spec}>{teacherSpec(row)}</span>
                  <span className={s.table_students}>{row._count.students.toLocaleString()}</span>
                  <span className={s.table_spark}>
                    <Sparkline trend={row.trend ?? [row._count.students]} delta={row.newStudents30d ?? 0} />
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── PDF Promo ──────────────────────────────────────────────────
function PdfTestPromo() {
  const t = useTranslations('LandingPage')
  const [previewRef, near] = useNearViewport<HTMLDivElement>()
  return (
    <div className={s.section_grid}>
      <div ref={previewRef} className={s.pdf_preview}>
        {near && <PdfParticleAnim />}
      </div>
      <div>
        <div className={s.eyebrow}>{t('pdf_eyebrow')}</div>
        <h2 className={s.section_h2}>
          {t('pdf_h2')} <span style={{ color: RED }}>{t('pdf_h2_hl')}</span>
        </h2>
        <p className={s.section_text}>{t('pdf_desc')}</p>
        <div className={s.tag_row}>
          {(['pdf_tag1', 'pdf_tag2', 'pdf_tag3', 'pdf_tag4', 'pdf_tag5'] as const).map(key => (
            <span key={key} className={s.tag_chip}>{t(key)}</span>
          ))}
        </div>
        <Link prefetch={false} href="/info-pdf-to-test" className={s.btn_red}>
          {t('pdf_btn')}
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14" /><path d="M13 5l7 7-7 7" /></svg>
        </Link>
      </div>
    </div>
  )
}

// ─── Features Block ─────────────────────────────────────────────

function FeaturesBlock() {
  const t = useTranslations('LandingPage')
  const [sectionRef, near] = useNearViewport<HTMLDivElement>()
  const isDesktop = useMediaQuery('(min-width: 861px)')
  const features = [
    { badgeKey: 'f1_badge', badgeColor: '#1f8a4c', titleKey: 'f1_title', descKey: 'f1_desc', kind: 'ico' as const, accent: '#ff7a3d' },
    { badgeKey: 'f2_badge', badgeColor: RED, titleKey: 'f2_title', descKey: 'f2_desc', kind: 'cube' as const, accent: RED },
    { badgeKey: 'f3_badge', badgeColor: '#7c3aed', titleKey: 'f3_title', descKey: 'f3_desc', kind: 'torus' as const, accent: '#7c3aed' },
  ]
  return (
    <div ref={sectionRef}>
      <div style={{ marginBottom: 32 }}>
        <div className={s.eyebrow}>{t('features_eyebrow')}</div>
        <h2 className={s.section_h2}>
          {t('features_h2')} <span style={{ color: RED }}>{t('features_h2_hl')}</span>
        </h2>
      </div>
      <div className={s.features_grid}>
        {features.map(f => (
          <div key={f.titleKey} className={s.feature_card}>
            <div className={s.feature_shape}>
              {isDesktop && near && <ThreeShape kind={f.kind} accent={f.accent} size={120} />}
            </div>
            <span className={s.feature_badge} style={{ color: f.badgeColor, background: `${f.badgeColor}18` }}>{t(f.badgeKey as Parameters<typeof t>[0])}</span>
            <div className={s.feature_title}>{t(f.titleKey as Parameters<typeof t>[0])}</div>
            <p className={s.feature_desc}>{t(f.descKey as Parameters<typeof t>[0])}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Learning Cycle ─────────────────────────────────────────────
function CourseCycle() {
  const t = useTranslations('LandingPage')
  const steps = [
    { labelKey: 'cycle_s1', subKey: 'cycle_s1s', icon: <path d="M12 3v18M5 10l7-7 7 7" /> },
    { labelKey: 'cycle_s2', subKey: 'cycle_s2s', icon: <><path d="M4 7h16M4 12h10M4 17h13" /></> },
    { labelKey: 'cycle_s3', subKey: 'cycle_s3s', icon: <><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></> },
  ]
  return (
    <div className={s.cycle_wrap}>
      <span className={s.cycle_or}>{t('cycle_or')}</span>
      <h3 className={s.cycle_h3}>
        {t('cycle_h3')} <span style={{ color: RED }}>{t('cycle_h3_hl')}</span> {t('cycle_h3_after')}
      </h3>
      <div className={s.cycle_steps}>
        {steps.map(({ labelKey, subKey, icon }, i, arr) => (
          <div key={labelKey} style={{ display: 'flex', alignItems: 'center', gap: 0 }}>
            <div className={s.cycle_step}>
              <span className={s.cycle_icon}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{icon}</svg>
              </span>
              <div className={s.cycle_label}>{t(labelKey as Parameters<typeof t>[0])}</div>
              <div className={s.cycle_sub}>{t(subKey as Parameters<typeof t>[0])}</div>
            </div>
            {i < arr.length - 1 && (
              <svg width="56" height="16" viewBox="0 0 56 16" fill="none" stroke="#d8a0a0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: 28, flexShrink: 0 }}>
                <path d="M2 8h46" /><path d="M40 3l8 5-8 5" />
              </svg>
            )}
          </div>
        ))}
      </div>
      <div className={s.cycle_caption}>{t('cycle_caption')}</div>
    </div>
  )
}

// ─── Posts Slider ───────────────────────────────────────────────
interface RealPost {
  id: string; title: string; createdAt: string; slug?: string | null
  teacher: { name: string; avatarUrl: string | null }
  category: { translations: { langCode: string; name: string }[] } | null
  viewCount: number; avgRating: number
  _count: { comments: number }
}

function PostCard({ post }: { post: RealPost }) {
  const t = useTranslations('LandingPage')
  const locale = useLocale()
  const cat = post.category?.translations.find(tr => tr.langCode === locale)?.name
    ?? post.category?.translations[0]?.name ?? 'Пост'
  // eslint-disable-next-line react-hooks/purity
  const d = Math.floor((Date.now() - new Date(post.createdAt).getTime()) / 60000)
  const ago = d < 60
    ? `${d} ${t('posts_ago_min')}`
    : d < 1440
    ? `${Math.floor(d/60)} ${t('posts_ago_hour')}`
    : `${Math.floor(d/1440)} ${t('posts_ago_day')}`
  return (
    <div className={s.post_card}>
      <div className={s.post_head}>
        <Avatar name={post.teacher.name} size={42} />
        <div>
          <div className={s.post_author}>{post.teacher.name}</div>
          <div className={s.post_meta}>{ago} · <span style={{ color: RED }}>{t('posts_teacher')}</span></div>
        </div>
      </div>
      <div className={s.post_cat}>{cat}</div>
      <div className={s.post_title}>{post.title}</div>
      <div className={s.post_foot}>
        <span className={s.post_stat}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#b4b4be" strokeWidth="1.8"><path d="M21 11.5a8.4 8.4 0 0 1-12 7.5L3 21l2-6a8.4 8.4 0 1 1 16-3.5z" /></svg>
          {post._count.comments}
        </span>
        <span className={s.post_stat}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#b4b4be" strokeWidth="1.8"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
          {post.viewCount >= 1000 ? `${(post.viewCount/1000).toFixed(1)}k` : post.viewCount}
        </span>
        {post.avgRating > 0 && (
          <span className={s.post_rating}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill={RED}><path d="M12 2l3 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.9 21l1.2-6.8-5-4.9 6.9-1z" /></svg>
            {post.avgRating.toFixed(1)}
          </span>
        )}
      </div>
      <Link prefetch={false} href={post.slug ? `/post/${post.slug}` : `/post/${slugify(post.title)}/${post.id}`} className={s.post_btn}>{t('posts_read')}</Link>
    </div>
  )
}

function PostsSlider() {
  const t = useTranslations('LandingPage')
  const [sectionRef, near] = useNearViewport<HTMLDivElement>()
  const ref = useRef<HTMLDivElement>(null)
  const [posts, setPosts] = useState<RealPost[]>([])
  const scroll = (dir: number) => ref.current?.scrollBy({ left: dir * 380, behavior: 'smooth' })

  useEffect(() => {
    if (!near) return
    fetch('/api/posts?onlyVip=true&limit=6')
      .then(r => r.ok ? r.json() : null)
      .then(async (d) => {
        if (d?.posts?.length >= 2) {
          setPosts(d.posts)
        } else {
          const fallback = await fetch('/api/posts?sortBy=viewCount&limit=4').then(r => r.ok ? r.json() : null)
          if (fallback?.posts?.length) setPosts(fallback.posts)
        }
      })
      .catch(() => {})
  }, [near])

  return (
    <div ref={sectionRef} style={{ paddingBottom: 50 }}>
      <div className={s.posts_head}>
        <div>
          <div className={s.eyebrow}>{t('posts_eyebrow')}</div>
          <h2 className={s.section_h2}>{t('posts_h2')} <span style={{ color: RED }}>{t('posts_h2_hl')}</span></h2>
        </div>
        <div className={s.posts_controls}>
          <Link prefetch={false} href="/posts" className={s.link_red}>{t('posts_all')}</Link>
          <div className={s.slider_btns}>
            {([-1, 1] as const).map(d => (
              <button key={d} className={s.slider_btn} onClick={() => scroll(d)}>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
                  style={{ transform: d < 0 ? 'scaleX(-1)' : 'none' }}>
                  <path d="M5 12h14" /><path d="M13 5l7 7-7 7" />
                </svg>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div ref={ref} className={s.posts_slider}>
        {posts.length > 0
          ? posts.map(p => <PostCard key={p.id} post={p} />)
          : Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className={s.post_card} style={{ background: '#f7f7fa', border: 'none' }}>
                <div style={{ height: 42, background: '#ececf2', borderRadius: 8 }} />
                <div style={{ height: 14, background: '#ececf2', borderRadius: 6, marginTop: 16, width: '60%' }} />
                <div style={{ height: 18, background: '#e4e4ea', borderRadius: 6, marginTop: 10, width: '85%' }} />
              </div>
            )
          )
        }
      </div>
    </div>
  )
}

// ─── Divider ────────────────────────────────────────────────────
function Divider() {
  return <div className={s.divider} />
}

// ─── SubNav ─────────────────────────────────────────────────────
function SubNavMore() {
  const t = useTranslations('LandingPage')
  const ref = useRef<HTMLDetailsElement>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) ref.current.open = false
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !ref.current) return
      ref.current.open = false
      ref.current.querySelector('summary')?.focus()
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  const close = () => { if (ref.current) ref.current.open = false }
  return (
    <details ref={ref} className={s.subnav_more} onToggle={e => setOpen(e.currentTarget.open)}>
      <summary className={s.subnav_link} aria-expanded={open} aria-controls='subnav-more-list'>
        <span className={s.subnav_dot} />
        {t('sub_more')}
        <svg className={s.subnav_chev} width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' aria-hidden='true'>
          <path d='M6 9l6 6 6-6' />
        </svg>
      </summary>
      <div id='subnav-more-list' className={s.subnav_menu} onClick={close}>
        <Link prefetch={false} href='/info-storage' className={s.subnav_menu_link}>{t('sub_more_storage')}</Link>
        <Link prefetch={false} href='/info-lecture' className={s.subnav_menu_link}>{t('sub_more_lecture')}</Link>
        <Link prefetch={false} href='/info-chess' className={s.subnav_menu_link}>{t('sub_more_chess')}</Link>
      </div>
    </details>
  )
}

function SubNav() {
  const t = useTranslations('LandingPage')
  const links = [
    { label: t('sub_teachers'), href: '/teachers' },
    { label: t('sub_posts'),    href: '/posts' },
    { label: t('sub_courses'),  href: '/workflows-list' },
    { label: t('sub_support'),  href: '/feedback' },
    { label: t('sub_vip'),      href: '/vip' },
    { label: t('sub_lecture'),  href: '/lecture' },
  ]
  return (
    <div className={s.subnav}>
      {links.map(l => (
        <Link prefetch={false} key={l.label} href={l.href} className={s.subnav_link}>
          <span className={s.subnav_dot} />
          {l.label}
        </Link>
      ))}
      <Link prefetch={false} href='/info-pdf-to-test' className={s.subnav_link}>
        <span className={s.subnav_dot} />
        {t('sub_pdf_from')}
        <svg width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'>
          <path d='M5 12h14' />
          <path d='M13 6l6 6-6 6' />
        </svg>
        {t('sub_pdf_to')}
      </Link>
      <SubNavMore />
    </div>
  )
}

// ─── Page ───────────────────────────────────────────────────────
export default function LandingPage({ audience = null, fontClass }: { audience?: Audience | null; fontClass: string }) {
  const sections: Record<SectionId, React.ReactNode> = {
    promo: <PromoVideo defaultRole={audience === 'student' ? 'students' : 'teachers'} />,
    video: <VideoSection />,
    calendar: <CalendarSection />,
    course: <CourseSection />,
    features: <FeaturesBlock />,
    teachers: <TeachersBlock />,
    lecture: <LecturePromo />,
    files: <FilesPromo />,
    pdf: <PdfTestPromo />,
    posts: <PostsSlider />,
  }
  return (
    <>
    <TeacherAppointmentBar />
    <div className={`${s.page} ${fontClass}`}>
      <div className={s.container}>
        <SubNav />
        <HeroSection audience={audience} />
        {SECTION_ORDER[audience ?? 'newUser'].map(id => (
          <Fragment key={id}>
            {id !== 'promo' && <Divider />}
            {sections[id]}
          </Fragment>
        ))}
      </div>
    </div>
    </>
  )
}
