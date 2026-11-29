'use client'

import {EVENT_COLORS, formatDateRu} from '@/shared/helpers/calendar/calendar.helpers'
import {eventAmount, isBillableEvent} from '@/shared/helpers/calendar/eventBilling'
import {ListChecks, NotebookText, Pencil, Trash2} from 'lucide-react'
import {CalendarEvent} from '@/shared/types/Calendar/calendar.types'
import {useLocale, useTranslations} from 'next-intl'
import {LessonPlanModal} from '@/widgets/Calendar/Modals/LessonPlanModal/LessonPlanModal'
import ModalWindowDefault from '@/shared/ui/Modals/ModalWindowDefault/ModalWindowDefault'
import { FEATURED_CURRENCIES, convertBetween, formatConverted } from '@/shared/utils/currencyConverter'
import { useEffect, useRef, useState } from 'react'
import styles from './CalendarEventModal.module.scss'

interface CalendarEventModalProps {
  event: CalendarEvent | null
  onClose: () => void
  onEdit?: (event: CalendarEvent) => void
  onDelete?: (id: string) => void
  readOnly?: boolean
  onStatusChange?: (id: string, status: NonNullable<CalendarEvent['status']>) => void
  onViewGroupPayment?: (eventId: string) => void
  onConfirm?: (id: string) => void
  onViewPayment?: (studentId: string) => void
  /** Ids of "checkpoint" lessons per the student's reminder cadence — see GET /api/teacher/calendar. */
  paymentDueEventIds?: Set<string>
}

export function CalendarEventModal({event, onClose, onEdit, onDelete, readOnly, onStatusChange, onViewGroupPayment, onConfirm, onViewPayment, paymentDueEventIds}: CalendarEventModalProps) {
  const t = useTranslations('calendar.eventModal')
  const tPlan = useTranslations('calendar.lessonPlan')
  const locale = useLocale()
  const intlLocale = locale === 'ru' ? 'ru-RU' : 'en-US'
  const [showTooltip, setShowTooltip] = useState(false)
  const [statusEventId, setStatusEventId] = useState<string | null>(null)
  const [planEventId, setPlanEventId] = useState<string | null>(null)
  const statusControl = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!statusEventId) return
    const dismiss = (pointer: PointerEvent) => {
      if (!statusControl.current?.contains(pointer.target as Node)) setStatusEventId(null)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [statusEventId])

  if (!event) return null
  if (event.lessonPlan && planEventId === event.id) {
    return (
      <LessonPlanModal isOpen onClose={() => setPlanEventId(null)}
        plan={event.lessonPlan} eyebrow={event.title} readOnly />
    )
  }

  const studentNames = event.studentNames?.filter(Boolean) ?? (event.studentName ? [event.studentName] : [])
  const isGroup = (event.studentIds?.length ?? studentNames.length) > 1
  const paymentDue = !readOnly && (paymentDueEventIds?.has(event.id) ?? false)
  const status = event.status ?? 'scheduled'
  const canChangeStatus = !readOnly && onStatusChange
  const editingStatus = canChangeStatus && statusEventId === event.id

  const colors = EVENT_COLORS[event.color] ?? EVENT_COLORS.purple

  const meetingCost = eventAmount(event)

  const STATUS_MAP = {
    scheduled: {label: t('statusScheduled'), bg: '#E6F1FB', color: '#0C447C'},
    completed: {label: t('statusCompleted'), bg: '#E1F5EE', color: '#085041'},
    cancelled: {label: t('statusCancelled'), bg: '#FCEBEB', color: '#A32D2D'}
  }

  const modalTitle = (
    <div className={styles.modalTitle}>
      <span className={styles.eyebrow}>{t('eventLabel')}</span>
      <span className={styles.title}>
        <span className={styles.colorDot} style={{background: colors.border}} />
        {event.title}
      </span>
    </div>
  )

  return (
    <ModalWindowDefault isOpen={!!event} onClose={onClose} additionalTitle={modalTitle}>
      <div className={styles.body}>
        {!readOnly && event.warning && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px',
            background: '#FEF3C7', borderRadius: 10, marginBottom: 12,
            border: '1px solid #FDE68A',
          }}>
            <span style={{
              width: 22, height: 22, borderRadius: '50%', background: '#F59E0B',
              color: '#fff', fontWeight: 800, fontSize: 13, display: 'flex',
              alignItems: 'center', justifyContent: 'center', flexShrink: 0,
            }}>!</span>
            <span style={{fontSize: 12, color: '#92400E', lineHeight: 1.4}}>
              Импортировано из Google Calendar. Проверьте и подтвердите запись.
            </span>
          </div>
        )}
        {paymentDue && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px',
            background: '#EFF6FF', borderRadius: 10, marginBottom: 12,
            border: '1px solid #BFDBFE',
          }}>
            <span style={{
              width: 22, height: 22, borderRadius: '50%', background: '#2563EB',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
            }}>
              <svg width='11' height='11' viewBox='0 0 24 24' fill='none' stroke='#fff' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'>
                <path d='M12 3c-3 3-8 3.5-8 3.5s-.5 8 8 14.5c8.5-6.5 8-14.5 8-14.5S15 6 12 3z' />
                <path d='M12 9v6M9.5 11.5h5' />
              </svg>
            </span>
            <span style={{fontSize: 12, color: '#1E40AF', lineHeight: 1.4}}>
              {t('paymentDueBadge')}
            </span>
          </div>
        )}
        {!readOnly && studentNames.length > 0 && (
          <InfoRow icon={<PersonIcon />} label={t(isGroup ? 'studentsLabel' : 'studentLabel')}>
            {studentNames.join(', ')}
          </InfoRow>
        )}
        <InfoRow icon={<ClockIcon />} label={t('timeLabel')}>
          {event.startTime} — {event.endTime}
        </InfoRow>
        {event.date && (
          <InfoRow icon={<CalIcon />} label={t('dateLabel')}>
            {formatDateRu(event.date, intlLocale)}
            {event.endDate && event.endDate > event.date && ` — ${formatDateRu(event.endDate, intlLocale)}`}
          </InfoRow>
        )}
        {event.subject && (
          <InfoRow icon={<BookIcon />} label={t('subjectLabel')}>
            <span className={styles.tag} style={{background: colors.bg, color: colors.title}}>
              {event.subject}
            </span>
          </InfoRow>
        )}
        {(event.status || canChangeStatus) && (
          <InfoRow icon={<CheckCircleIcon />} label={t('statusLabel')}>
            <span ref={statusControl} className={styles.statusControl} onKeyDown={key => {
              if (key.key === 'Escape') setStatusEventId(null)
            }}>
              {canChangeStatus ? (
                <button id='calendar-event-status' type='button' className={`${styles.tag} ${styles.statusButton}`}
                  style={{background: STATUS_MAP[status].bg, color: STATUS_MAP[status].color}}
                  aria-expanded={Boolean(editingStatus)} onClick={() => setStatusEventId(editingStatus ? null : event.id)}>
                  {STATUS_MAP[status].label} ▾
                </button>
              ) : (
                <span className={styles.tag} style={{background: STATUS_MAP[status].bg, color: STATUS_MAP[status].color}}>
                  {STATUS_MAP[status].label}
                </span>
              )}
              {editingStatus && (
                <span className={styles.statusOptions} role='group' aria-label={t('changeStatus')}>
                  {(Object.keys(STATUS_MAP) as (keyof typeof STATUS_MAP)[]).map(option => (
                    <button key={option} type='button' onClick={() => {
                      onStatusChange(event.id, option)
                      setStatusEventId(null)
                      document.getElementById('calendar-event-status')?.focus()
                    }}>{STATUS_MAP[option].label}</button>
                  ))}
                </span>
              )}
            </span>
          </InfoRow>
        )}
        {readOnly && event.paymentDue && (
          <InfoRow icon={<RubIcon />} label={t('ownPaymentDue')}>
            {event.paymentDue.amount.toLocaleString(locale)} {event.paymentDue.currency}
          </InfoRow>
        )}
        {!readOnly && meetingCost != null && (() => {
          // formatConverted takes a RUB amount — convert the event's own
          // currency into RUB first, otherwise a BYN price gets displayed as
          // if it were RUB (156 BYN showing up as "≈5.62 BYN" in its own row).
          const costCurrency = event.serviceCurrency ?? 'RUB'
          const meetingCostInRub = convertBetween(meetingCost, costCurrency, 'RUB')
          const conversionTargets = FEATURED_CURRENCIES.filter(c => c.code !== costCurrency)
          return (
          <InfoRow icon={<RubIcon />} label={t('costLabel')}>
            <span style={{fontWeight: 700, marginRight: 8}}>{meetingCost.toLocaleString()} {costCurrency}</span>
            {isGroup && <span className={styles.perParticipant}>{t('perParticipant')}</span>}
            {event.serviceTitle && (
              <span style={{fontSize: 11, color: '#9CA3AF', marginRight: 8}}>
                ({event.serviceTitle})
              </span>
            )}
            <span
              style={{position: 'relative', display: 'inline-block'}}
              onMouseEnter={() => setShowTooltip(true)}
              onMouseLeave={() => setShowTooltip(false)}
            >
              <svg
                width='14' height='14' viewBox='0 0 24 24' fill='none'
                stroke='currentColor' strokeWidth='1.8' strokeLinecap='round'
                style={{cursor: 'pointer', color: '#9CA3AF', display: 'block'}}
              >
                <circle cx='12' cy='12' r='10' />
                <path d='M12 16v-4M12 8h.01' />
              </svg>
              {showTooltip && (
                <div className={styles.currencyTooltip}>
                  {conversionTargets.slice(0, 8).map(c => (
                    <div key={c.code} className={styles.currencyRow}>
                      <span>{c.flag}</span>
                      <span>{c.code}</span>
                      <span style={{marginLeft: 'auto', fontWeight: 600}}>{formatConverted(meetingCostInRub, c)}</span>
                    </div>
                  ))}
                </div>
              )}
            </span>
            {isGroup && onViewGroupPayment && isBillableEvent(event) && (
              <button type='button' className={styles.btnSecondary} onClick={() => onViewGroupPayment(event.id)}>
                {t('groupPayment')}
              </button>
            )}
          </InfoRow>
          )
        })()}
        {event.description && (
          <div className={styles.descBlock}>
            <span className={styles.descLabel}>{t('descLabel')}</span>
            <p className={styles.descText}>{event.description}</p>
          </div>
        )}
      </div>

      <div className={styles.footer}>
        {event.lessonPlan && (
          <button type='button' className={`${styles.btnSecondary} ${styles.btnPlan}`} onClick={() => setPlanEventId(event.id)}>
            <NotebookText size={15} aria-hidden='true' /> {tPlan('viewFullPlan')}
          </button>
        )}
        {paymentDue && !isGroup && event.studentId && onViewPayment && (
          <button
            className={styles.btnSecondary}
            style={{background: '#2563EB', color: '#fff', borderColor: '#2563EB'}}
            onClick={() => onViewPayment(event.studentId!)}
          >
            {t('paymentDueBtn')}
          </button>
        )}
        {!readOnly && event.warning && onConfirm && (
          <button
            className={styles.btnSecondary}
            style={{background: '#10B981', color: '#fff', borderColor: '#10B981'}}
            onClick={() => { onConfirm(event.id); onClose() }}
          >
            ✓ Подтвердить
          </button>
        )}
        {!readOnly && onEdit && (
          <button type='button' className={`${styles.btnSecondary} ${styles.btnEdit}`} onClick={() => onEdit(event)}><Pencil size={15} aria-hidden='true' /> {t('edit')}</button>
        )}
        {canChangeStatus && (
          <button type='button' className={`${styles.btnSecondary} ${styles.btnStatus}`} onClick={() => {
            setStatusEventId(event.id)
            document.getElementById('calendar-event-status')?.focus()
          }}><ListChecks size={15} aria-hidden='true' /> {t('changeStatus')}</button>
        )}
        {!readOnly && onDelete && (
          <button type='button' className={styles.btnDanger} onClick={() => onDelete(event.id)}><Trash2 size={15} aria-hidden='true' /> {t('delete')}</button>
        )}
      </div>
    </ModalWindowDefault>
  )
}

function InfoRow({icon, label, children}: {icon: React.ReactNode; label: string; children: React.ReactNode}) {
  return (
    <div className={styles.row}>
      <div className={styles.rowIcon}>{icon}</div>
      <div className={styles.rowContent}>
        <span className={styles.rowLabel}>{label}</span>
        <span className={styles.rowValue}>{children}</span>
      </div>
    </div>
  )
}

const PersonIcon = () => (
  <svg width='14' height='14' viewBox='0 0 24 24' fill='none'>
    <path d='M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2' stroke='currentColor' strokeWidth='1.6' strokeLinecap='round' />
    <circle cx='12' cy='7' r='4' stroke='currentColor' strokeWidth='1.6' />
  </svg>
)
const ClockIcon = () => (
  <svg width='14' height='14' viewBox='0 0 24 24' fill='none'>
    <circle cx='12' cy='12' r='9' stroke='currentColor' strokeWidth='1.6' />
    <path d='M12 7v5l3 3' stroke='currentColor' strokeWidth='1.6' strokeLinecap='round' strokeLinejoin='round' />
  </svg>
)
const CalIcon = () => (
  <svg width='14' height='14' viewBox='0 0 24 24' fill='none'>
    <rect x='3' y='4' width='18' height='18' rx='2' stroke='currentColor' strokeWidth='1.6' />
    <path d='M16 2v4M8 2v4M3 10h18' stroke='currentColor' strokeWidth='1.6' strokeLinecap='round' />
  </svg>
)
const BookIcon = () => (
  <svg width='14' height='14' viewBox='0 0 24 24' fill='none'>
    <path
      d='M2 3h6a4 4 0 014 4v14a3 3 0 00-3-3H2z'
      stroke='currentColor'
      strokeWidth='1.6'
      strokeLinecap='round'
      strokeLinejoin='round'
    />
    <path
      d='M22 3h-6a4 4 0 00-4 4v14a3 3 0 013-3h7z'
      stroke='currentColor'
      strokeWidth='1.6'
      strokeLinecap='round'
      strokeLinejoin='round'
    />
  </svg>
)
const CheckCircleIcon = () => (
  <svg width='14' height='14' viewBox='0 0 24 24' fill='none'>
    <circle cx='12' cy='12' r='9' stroke='currentColor' strokeWidth='1.6' />
    <path d='M9 12l2 2 4-4' stroke='currentColor' strokeWidth='1.6' strokeLinecap='round' strokeLinejoin='round' />
  </svg>
)
const RubIcon = () => (
  <svg width='14' height='14' viewBox='0 0 24 24' fill='none'>
    <path d='M6 4h8a4 4 0 010 8H6M6 12h10M6 16h10M6 8v12' stroke='currentColor' strokeWidth='1.6' strokeLinecap='round' strokeLinejoin='round' />
  </svg>
)
