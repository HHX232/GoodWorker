'use client'

import {useState, useEffect, useRef} from 'react'
import {useRouter} from 'next/navigation'
import {CalendarEvent, CalendarEventColor, LessonPlan} from '@/shared/types/Calendar/calendar.types'
import {EVENT_COLORS, formatDateKey} from '@/shared/helpers/calendar/calendar.helpers'
import {MAX_RECURRENCE_OCCURRENCES, generateRecurrenceDates, pluralize} from '@/shared/helpers/calendar/recurrence.helpers'
import {formatGradeLabel} from '@/shared/lib/formatGrade'
import {useLocale, useTranslations} from 'next-intl'
import {toast} from 'sonner'
import styles from './CalendarCreateModal.module.scss'
import ModalWindowDefault from '@/shared/ui/Modals/ModalWindowDefault/ModalWindowDefault'
import {LessonPlanModal} from '@/widgets/Calendar/Modals/LessonPlanModal/LessonPlanModal'
import {CategorySelect, getCategoryPath, useCategories} from '@/shared/ui/inputs/CategorySelect/CategorySelect'
import {DateTimePickerField} from '@/shared/ui/Calendar/DateTimePickerField'
import selectStyles from '@/shared/ui/inputs/SelectUI/SelectUI.module.scss'
import {SelectUI} from '@/shared/ui/inputs/SelectUI/SelectUI'
import {InsufficientBalanceModal} from '@/widgets/Wallet/InsufficientBalanceModal/InsufficientBalanceModal'
import {formatCents} from '@/widgets/Wallet/useTopUpForm'

type Tab = 'event' | 'note' | 'homework'

interface ServiceOption {
  id: string
  title: string
  price: number
  duration: number
  currency?: string
}

interface StudentOption {
  id: string
  name: string
  schoolGrade?: number | null
  courseNumber?: number | null
}

interface CalendarCreateModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: (event: Omit<CalendarEvent, 'id'> & {id?: string}) => void
  onSaveMany?: (events: Omit<CalendarEvent, 'id'>[]) => void
  initialDate?: string | null
  initialStartTime?: string | null
  initialEndTime?: string | null
  initialEndDate?: string | null
  editingEvent?: CalendarEvent | null
  teacherServices?: ServiceOption[]
  teacherStudents?: StudentOption[]
  teacherCategoryIds?: string[]
  isVip?: boolean
  initialStudentId?: string | null
}

const NO_STUDENTS: StudentOption[] = []
const DEFAULT_DURATION_MS = 60 * 60 * 1000

// Calendar form values are civil dates and times. UTC arithmetic keeps the same
// duration across midnight without shifting the selected fields at a DST transition.
function calendarTime(date: string, time: string): number {
  return Date.parse(`${date}T${time}:00Z`)
}

function formTime(date: string, time: string, offset: number): {date: string; time: string} {
  const iso = new Date(calendarTime(date, time) + offset).toISOString()
  return {date: iso.slice(0, 10), time: iso.slice(11, 16)}
}

const COLOR_OPTIONS = Object.keys(EVENT_COLORS) as CalendarEventColor[]

const EMPTY_FORM = {
  title: '',
  date: '',
  endDate: '',
  startTime: '09:00',
  endTime: '10:00',
  studentIds: [] as string[],
  studentNames: [] as string[],
  studentName: '',
  subject: '',
  categoryId: '',
  description: '',
  status: 'scheduled' as CalendarEvent['status'],
  color: 'purple' as CalendarEventColor
}

export function CalendarCreateModal({
  isOpen,
  onClose,
  onSave,
  onSaveMany,
  initialDate,
  initialStartTime,
  initialEndTime,
  initialEndDate,
  editingEvent,
  teacherServices,
  teacherStudents = NO_STUDENTS,
  teacherCategoryIds,
  initialStudentId,
}: CalendarCreateModalProps) {
  const t = useTranslations('calendar.createModal')
  const tDashboard = useTranslations('dashboard')
  const tHomework = useTranslations('homework')
  const tPlan = useTranslations('calendar.lessonPlan')
  const router = useRouter()
  const locale = useLocale()
  const {data: categories = []} = useCategories(locale)
  const [tab, setTab] = useState<Tab>('event')
  const [studentSearch, setStudentSearch] = useState('')
  const [studentPickerOpen, setStudentPickerOpen] = useState(false)
  const studentPicker = useRef<HTMLDivElement>(null)
  const studentTrigger = useRef<HTMLButtonElement>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [endEdited, setEndEdited] = useState(false)
  const planRequest = useRef<AbortController | null>(null)
  const [selectedServiceId, setSelectedServiceId] = useState('')
  const [lessonPlan, setLessonPlan] = useState<LessonPlan | null>(null)
  const [generatingPlan, setGeneratingPlan] = useState(false)
  const [studentFieldError, setStudentFieldError] = useState(false)
  const [subjectFieldError, setSubjectFieldError] = useState(false)
  const [serviceFieldError, setServiceFieldError] = useState(false)
  const [planModalOpen, setPlanModalOpen] = useState(false)
  const [autoSummary, setAutoSummary] = useState('')
  const [repeatEnabled, setRepeatEnabled] = useState(false)
  const [repeatFreq, setRepeatFreq] = useState<'daily' | 'weekly' | 'monthly'>('weekly')
  const [repeatInterval, setRepeatInterval] = useState(1)
  const [repeatWeekdays, setRepeatWeekdays] = useState<number[]>([])
  const [repeatEndType, setRepeatEndType] = useState<'count' | 'until'>('count')
  const [repeatCount, setRepeatCount] = useState(8)
  const [repeatUntil, setRepeatUntil] = useState('')
  const [additionalNotes, setAdditionalNotes] = useState('')
  const [insufficientBalance, setInsufficientBalance] = useState<{neededCents: number; availableCents: number} | null>(null)

  useEffect(() => {
    if (!studentPickerOpen) return
    const dismiss = (pointer: PointerEvent) => {
      if (!studentPicker.current?.contains(pointer.target as Node)) setStudentPickerOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [studentPickerOpen])

  useEffect(() => () => planRequest.current?.abort(), [isOpen, editingEvent?.id])

  useEffect(() => {
    if (!isOpen) { setTab('event'); setStudentPickerOpen(false); return }
    setStudentFieldError(false)
    setStudentSearch('')
    setSubjectFieldError(false)
    setServiceFieldError(false)
    setPlanModalOpen(false)
    setGeneratingPlan(false)
    setRepeatEnabled(false)
    setRepeatFreq('weekly')
    setRepeatInterval(1)
    setRepeatWeekdays([])
    setRepeatEndType('count')
    setRepeatCount(8)
    setRepeatUntil('')
    setAdditionalNotes('')
    if (editingEvent) {
      setEndEdited(true)
      setTab(editingEvent.noteType === 'note' ? 'note' : 'event')
      setForm({
        title: editingEvent.title,
        date: editingEvent.date,
        endDate: editingEvent.endDate ?? '',
        startTime: editingEvent.startTime,
        endTime: editingEvent.endTime,
        studentIds: editingEvent.studentIds ?? (editingEvent.studentId ? [editingEvent.studentId] : []),
        studentNames: editingEvent.studentNames ?? (editingEvent.studentName ? [editingEvent.studentName] : []),
        studentName: editingEvent.studentName ?? '',
        subject: editingEvent.subject ?? '',
        categoryId: editingEvent.categoryId ?? '',
        description: editingEvent.description ?? '',
        status: editingEvent.status ?? 'scheduled',
        color: editingEvent.color
      })
      setSelectedServiceId(editingEvent.serviceId ?? '')
      setLessonPlan(editingEvent.lessonPlan ?? null)
      setAutoSummary(editingEvent.lessonPlan?.summary ?? '')
    } else {
      const preselectedStudent = initialStudentId
        ? teacherStudents.find((s) => s.id === initialStudentId)
        : undefined
      const date = initialDate ?? formatDateKey(new Date())
      const startTime = initialStartTime ?? EMPTY_FORM.startTime
      const proposedEndDate = initialEndDate ?? date
      const validEnd = initialEndTime &&
        calendarTime(proposedEndDate, initialEndTime) > calendarTime(date, startTime)
      setEndEdited(Boolean(validEnd))
      const end = validEnd
        ? {date: proposedEndDate, time: initialEndTime}
        : formTime(date, startTime, DEFAULT_DURATION_MS)
      setForm({
        ...EMPTY_FORM,
        date,
        startTime,
        endDate: end.date,
        endTime: end.time,
        studentIds: preselectedStudent ? [preselectedStudent.id] : [],
        studentNames: preselectedStudent ? [preselectedStudent.name] : [],
        studentName: preselectedStudent?.name ?? ''
      })
      setSelectedServiceId('')
      setLessonPlan(null)
      setAutoSummary('')
    }
  }, [isOpen, editingEvent, initialDate, initialStartTime, initialEndTime, initialEndDate, initialStudentId, teacherStudents])

  const set =
    (key: keyof typeof EMPTY_FORM) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((prev) => ({...prev, [key]: e.target.value}))

  const endDate = form.endDate || form.date
  const studentQuery = studentSearch.trim().toLocaleLowerCase()
  const visibleStudents = teacherStudents.filter(student => student.name.toLocaleLowerCase().includes(studentQuery))
  const updateStart = (value: Partial<Pick<typeof EMPTY_FORM, 'date' | 'startTime'>>) => {
    setForm(prev => {
      const next = {...prev, ...value}
      return endEdited ? next : {...next, endDate: next.date, endTime: next.startTime}
    })
  }
  const updateEnd = (value: Partial<Pick<typeof EMPTY_FORM, 'endDate' | 'endTime'>>) => {
    setEndEdited(true)
    setForm(prev => ({...prev, ...value}))
  }
  const renderDates = () => (
    <div className={styles.row}>
      <div className={styles.field}>
        <label className={styles.label} htmlFor='ce-start-date'>
          {tab === 'event' ? t('startLabel') : tab === 'homework' ? tHomework('sendAtLabel') : t('startDateLabel')}
        </label>
        <DateTimePickerField id='ce-start-date' date={form.date} allowPast
          time={tab === 'event' ? form.startTime : undefined}
          onDateChange={date => updateStart({date})}
          onTimeChange={tab === 'event' ? startTime => updateStart({startTime}) : undefined} />
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor='ce-end-date'>
          {tab === 'event' ? t('endLabel') : tab === 'homework' ? tHomework('dueAtLabel') : t('endDateLabel')}
        </label>
        <DateTimePickerField id='ce-end-date' date={endDate} minDate={form.date}
          time={tab === 'event' ? form.endTime : undefined}
          onDateChange={endDate => updateEnd({endDate})}
          onTimeChange={tab === 'event' ? endTime => updateEnd({endTime}) : undefined} />
      </div>
    </div>
  )

  const handleGeneratePlan = async () => {
    if (form.studentIds.length !== 1) {
      setStudentFieldError(true)
      toast.error(tPlan(form.studentIds.length ? 'singleStudentRequired' : 'studentRequired'))
      return
    }
    if (!form.categoryId) {
      setSubjectFieldError(true)
      toast.error(tPlan('subjectRequired'))
      return
    }
    const request = new AbortController()
    planRequest.current?.abort()
    planRequest.current = request
    setGeneratingPlan(true)
    try {
      const res = await fetch('/api/teacher/lesson-plan', {
        method: 'POST',
        signal: request.signal,
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({studentId: form.studentIds[0], categoryId: form.categoryId, additionalNotes: additionalNotes.trim() || undefined}),
      })
      const data = await res.json()
      if (request.signal.aborted) return
      if (!res.ok) {
        if (res.status === 402 && data.error === 'INSUFFICIENT_BALANCE') {
          setInsufficientBalance({neededCents: data.neededCents, availableCents: data.availableCents})
          return
        }
        throw new Error(data.error ?? 'Failed to generate plan')
      }
      if (data.chargedCents > 0) {
        toast.success(tPlan('chargedToast', {amount: formatCents(data.chargedCents)}))
      }
      const plan: LessonPlan = data
      setLessonPlan(plan)
      setForm((prev) => ({
        ...prev,
        description: !prev.description.trim() || prev.description === autoSummary ? plan.summary : prev.description,
      }))
      setAutoSummary(plan.summary)
    } catch {
      if (!request.signal.aborted) toast.error(tPlan('generateError'))
    } finally {
      if (planRequest.current === request && !request.signal.aborted) setGeneratingPlan(false)
    }
  }

  const handleSave = () => {
    if (!form.title.trim()) {
      document.getElementById('ce-title')?.focus()
      return
    }
    if (!form.date || endDate < form.date || (tab === 'event' &&
        (!form.startTime || !form.endTime || (endDate === form.date && form.endTime <= form.startTime)))) {
      toast.error(t('invalidDateRange'))
      return
    }
    if (tab === 'event' && teacherServices && teacherServices.length > 0 && !selectedServiceId) {
      setServiceFieldError(true)
      toast.error(t('serviceRequired'))
      return
    }
    const svc = teacherServices?.find(s => s.id === selectedServiceId)
    const subjectPath = form.categoryId ? getCategoryPath(form.categoryId, categories) : ''

    const baseEvent: Omit<CalendarEvent, 'id' | 'date'> = {
      title: form.title.trim(),
      startTime: form.startTime,
      endTime: form.endTime,
      endDate: endDate > form.date ? endDate : undefined,
      color: form.color,
      status: form.status,
      studentIds: form.studentIds.length ? form.studentIds : undefined,
      studentNames: form.studentNames.length ? form.studentNames : undefined,
      studentId: form.studentIds[0],
      studentName: form.studentNames[0] ?? (form.studentName.trim() || undefined),
      paidStudentIds: editingEvent?.paidStudentIds?.filter(id => form.studentIds.includes(id)),
      subject: subjectPath || undefined,
      categoryId: form.categoryId || undefined,
      description: form.description.trim() || undefined,
      noteType: tab === 'note' ? 'note' : undefined,
      lessonPlan: lessonPlan ?? undefined,
      ...(svc ? {
        serviceId: svc.id,
        serviceTitle: svc.title,
        servicePrice: svc.price,
        serviceCurrency: svc.currency,
        serviceDurationMinutes: svc.duration,
      } : {}),
    }

    if (!isEditing && repeatEnabled && onSaveMany) {
      if (repeatFreq === 'weekly' && repeatWeekdays.length === 0) {
        toast.error(t('repeatWeekdaysRequired'))
        return
      }
      const dates = generateRecurrenceDates({
        freq: repeatFreq,
        interval: repeatInterval,
        byWeekday: repeatWeekdays,
        endType: repeatEndType,
        count: repeatCount,
        until: repeatUntil || undefined,
        startDate: form.date,
      })
      if (dates.length === 0) {
        toast.error(t('repeatGenerateError'))
        return
      }
      if (dates.length > MAX_RECURRENCE_OCCURRENCES) {
        toast.error(t('repeatTooMany'))
        return
      }
      const recurrenceRule = {
        freq: repeatFreq,
        interval: repeatInterval,
        byWeekday: repeatFreq === 'weekly' ? repeatWeekdays : undefined,
        count: repeatEndType === 'count' ? repeatCount : undefined,
        until: repeatEndType === 'until' ? repeatUntil : undefined,
      }
      const offset = Date.parse(endDate) - Date.parse(form.date)
      onSaveMany(dates.map(date => ({
        ...baseEvent,
        date,
        endDate: offset ? new Date(Date.parse(date) + offset).toISOString().slice(0, 10) : undefined,
        recurrenceRule,
      })))
      return
    }

    onSave({
      ...(editingEvent ? {id: editingEvent.id} : {}),
      ...baseEvent,
      date: form.date,
    })
  }

  const isEditing = !!editingEvent

  const toggleWeekday = (idx: number) => {
    setRepeatWeekdays((prev) => (prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx].sort()))
  }

  const handleToggleRepeat = (checked: boolean) => {
    setRepeatEnabled(checked)
    if (checked && repeatWeekdays.length === 0 && form.date) {
      const [y, m, d] = form.date.split('-').map(Number)
      const jsDay = new Date(y, m - 1, d).getDay()
      setRepeatWeekdays([(jsDay + 6) % 7])
    }
  }

  const freqUnitForms: Record<'daily' | 'weekly' | 'monthly', [string, string, string]> = {
    daily: [t('repeatIntervalUnitDaily_one'), t('repeatIntervalUnitDaily_few'), t('repeatIntervalUnitDaily_many')],
    weekly: [t('repeatIntervalUnitWeekly_one'), t('repeatIntervalUnitWeekly_few'), t('repeatIntervalUnitWeekly_many')],
    monthly: [t('repeatIntervalUnitMonthly_one'), t('repeatIntervalUnitMonthly_few'), t('repeatIntervalUnitMonthly_many')],
  }

  const modalTitle = (
    <div className={styles.modalTitle}>
      <span className={styles.eyebrow}>{isEditing ? t('editEvent') : t('newEvent')}</span>
      <span className={styles.title}>{isEditing ? t('editTitle') : t('createTitle')}</span>
    </div>
  )

  return (
    <>
    <ModalWindowDefault isOpen={isOpen} onClose={onClose} additionalTitle={modalTitle} extraClass={styles.wideModal}>

      {/* Tab switcher */}
      <div className={styles.tabRow}>
        <button
          type='button'
          className={`${styles.tabBtn} ${tab === 'event' ? styles.tabBtnActive : ''}`}
          onClick={() => setTab('event')}
        >
          Событие
        </button>
        <button type='button' className={`${styles.tabBtn} ${tab === 'note' ? styles.tabBtnActive : ''}`} onClick={() => setTab('note')}>
          Заметка
        </button>
        <button
          type='button'
          className={`${styles.tabBtn} ${tab === 'homework' ? styles.tabBtnActive : ''}`}
          onClick={() => setTab('homework')}
        >
          Д/З
        </button>
      </div>

      {tab === 'homework' ? (
        <div className={styles.hwPanel}>
          <p className={styles.hwPanelTitle}>Создать домашнее задание</p>
          <p className={styles.hwPanelSub}>Перейдите в конструктор, чтобы добавить блоки и назначить студентам.</p>
          {renderDates()}
          <button
            type='button'
            className={styles.hwPanelBtn}
            onClick={() => {
              const params = new URLSearchParams({sendAt: form.date, dueAt: `${endDate}T23:59`})
              router.push(`/homework/create?${params}`)
              onClose()
            }}
          >
            Перейти в конструктор →
          </button>
        </div>
      ) : tab === 'note' ? (
        <>
          <div className={styles.body}>
            <div className={styles.field}>
              <label className={styles.label}>Заголовок</label>
              <input id='ce-title' className={styles.input} type='text' placeholder='Название заметки...' value={form.title} onChange={set('title')} autoFocus />
            </div>
            {renderDates()}
            <div className={styles.field}>
              <label className={styles.label}>Текст заметки</label>
              <textarea className={styles.textarea} placeholder='Напишите заметку...' value={form.description} onChange={set('description')} rows={5} />
            </div>
          </div>
          <div className={styles.footer}>
            <button className={styles.btnSecondary} onClick={onClose}>
              {t('cancel')}
            </button>
            <button className={styles.btnPrimary} onClick={handleSave} disabled={generatingPlan}>
              {isEditing ? t('save') : t('create')}
            </button>
          </div>
        </>
      ) : (<>
      <div className={styles.body}>
        <div className={styles.field}>
          <label className={styles.label}>{t('titleLabel')}</label>
          <input
            id='ce-title'
            className={styles.input}
            type='text'
            placeholder={t('titlePlaceholder')}
            value={form.title}
            onChange={set('title')}
            autoFocus
          />
        </div>

        {renderDates()}
        <div className={styles.field}>
          <label className={styles.label} htmlFor={teacherStudents.length ? 'ce-student-trigger' : 'ce-student-text'}>{t('studentsLabel')}</label>
          {teacherStudents.length > 0 ? (
            <div ref={studentPicker} className={selectStyles.wrapper} onKeyDown={event => {
              if (event.key !== 'Escape' || !studentPickerOpen) return
              event.stopPropagation()
              setStudentPickerOpen(false)
              studentTrigger.current?.focus()
            }}>
              <button ref={studentTrigger} id='ce-student-trigger' type='button'
                className={`${selectStyles.trigger} ${studentFieldError ? selectStyles.triggerError : ''}`}
                aria-expanded={studentPickerOpen} aria-controls={studentPickerOpen ? 'ce-student-picker' : undefined}
                onClick={() => {
                  if (!studentPickerOpen) setStudentSearch('')
                  setStudentPickerOpen(!studentPickerOpen)
                }}>
                <span className={selectStyles.triggerLabel} title={form.studentNames.join(', ')}>
                  {form.studentNames.filter(Boolean).join(', ') || t('studentPlaceholder')}
                </span>
                <svg className={`${selectStyles.arrow} ${studentPickerOpen ? selectStyles.arrowOpen : ''}`} width='12' height='12'
                  viewBox='0 0 12 12' fill='none' aria-hidden='true'>
                  <path d='M2 4L6 8L10 4' stroke='currentColor' strokeWidth='1.5' strokeLinecap='round' />
                </svg>
              </button>
              {studentPickerOpen && (
                <div id='ce-student-picker' className={`${selectStyles.dropdown} ${styles.studentDropdown}`}>
                  <input id='ce-student-search' className={styles.input} type='search'
                    placeholder={t('studentSearch')} aria-label={t('studentSearch')} value={studentSearch} autoFocus
                    onChange={event => setStudentSearch(event.target.value)} />
                  <div className={styles.studentOptions}>
                    {visibleStudents.length === 0 && <p role='status' className={styles.studentEmpty}>{tDashboard('noResults')}</p>}
                    {visibleStudents.map(student => {
                      const checked = form.studentIds.includes(student.id)
                      const grade = formatGradeLabel(student.schoolGrade, student.courseNumber)
                      return (
                        <label key={student.id} className={`${selectStyles.dropdownItem} ${styles.studentOption} ${checked ? selectStyles.dropdownItemActive : ''}`}>
                          <input type='checkbox' checked={checked} onChange={() => {
                            setStudentFieldError(false)
                            planRequest.current?.abort()
                            setGeneratingPlan(false)
                            const savedPlan = editingEvent?.lessonPlan ?? null
                            if (lessonPlan && lessonPlan !== savedPlan) {
                              setLessonPlan(savedPlan)
                              setAutoSummary(savedPlan?.summary ?? '')
                            }
                            setForm(prev => {
                              const studentIds = checked ? prev.studentIds.filter(id => id !== student.id) : [...prev.studentIds, student.id]
                              const studentNames = studentIds.map(id => teacherStudents.find(item => item.id === id)?.name ??
                                prev.studentNames[prev.studentIds.indexOf(id)] ?? '')
                              const description = lessonPlan && lessonPlan !== savedPlan && prev.description === autoSummary
                                ? (editingEvent?.description ?? '') : prev.description
                              return {...prev, studentIds, studentNames, studentName: '', description}
                            })
                          }} />
                          <span>{student.name}{grade ? ` (${grade})` : ''}</span>
                        </label>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <input
              id='ce-student-text'
              className={styles.input}
              type='text'
              placeholder={t('studentPlaceholder')}
              value={form.studentName}
              onChange={set('studentName')}
            />
          )}
        </div>

        {!isEditing && (
          <button
            type='button'
            className={`${styles.repeatToggle} ${repeatEnabled ? styles.repeatToggleActive : ''}`}
            onClick={() => handleToggleRepeat(!repeatEnabled)}
          >
            <span className={styles.repeatToggleDot} />
            {t('repeatLabel')}
          </button>
        )}

        {!isEditing && repeatEnabled && (
          <div className={styles.repeatPanel}>
            <div className={styles.row}>
              <div className={styles.field}>
                <label className={styles.label}>{t('repeatFreqLabel')}</label>
                <SelectUI
                  value={repeatFreq}
                  onChange={(v) => setRepeatFreq(v as 'daily' | 'weekly' | 'monthly')}
                  options={[
                    {value: 'daily', label: t('repeatFreqDaily')},
                    {value: 'weekly', label: t('repeatFreqWeekly')},
                    {value: 'monthly', label: t('repeatFreqMonthly')},
                  ]}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>{t('repeatIntervalLabel')}</label>
                <div className={styles.intervalRow}>
                  <input
                    className={styles.input}
                    type='number'
                    min={1}
                    max={30}
                    value={repeatInterval}
                    onChange={(e) => setRepeatInterval(Math.max(1, Number(e.target.value) || 1))}
                  />
                  <span className={styles.intervalUnit}>
                    {pluralize(locale, repeatInterval, freqUnitForms[repeatFreq])}
                  </span>
                </div>
              </div>
            </div>

            {repeatFreq === 'weekly' && (
              <div className={styles.field}>
                <label className={styles.label}>{t('repeatWeekdaysLabel')}</label>
                <div className={styles.weekdayPicker}>
                  {[t('weekdayMon'), t('weekdayTue'), t('weekdayWed'), t('weekdayThu'), t('weekdayFri'), t('weekdaySat'), t('weekdaySun')].map((label, i) => (
                    <button
                      key={i}
                      type='button'
                      className={`${styles.weekdayChip} ${repeatWeekdays.includes(i) ? styles.weekdayChipSelected : ''}`}
                      onClick={() => toggleWeekday(i)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className={styles.field}>
              <label className={styles.label}>{t('repeatEndLabel')}</label>
              <div className={styles.repeatEndTabRow}>
                <button
                  type='button'
                  className={`${styles.tabBtn} ${repeatEndType === 'count' ? styles.tabBtnActive : ''}`}
                  onClick={() => setRepeatEndType('count')}
                >
                  {t('repeatEndByCount')}
                </button>
                <button
                  type='button'
                  className={`${styles.tabBtn} ${repeatEndType === 'until' ? styles.tabBtnActive : ''}`}
                  onClick={() => setRepeatEndType('until')}
                >
                  {t('repeatEndByDate')}
                </button>
              </div>
              {repeatEndType === 'count' ? (
                <input
                  className={styles.input}
                  type='number'
                  min={1}
                  max={MAX_RECURRENCE_OCCURRENCES}
                  value={repeatCount}
                  onChange={(e) => setRepeatCount(Math.max(1, Number(e.target.value) || 1))}
                />
              ) : (
                <DateTimePickerField date={repeatUntil} minDate={form.date} onDateChange={setRepeatUntil} />
              )}
            </div>
          </div>
        )}

        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label}>{t('subjectLabel')}</label>
            <CategorySelect
              langCode={locale}
              canSelectMany={false}
              maxLevel={3}
              allowedRootIds={teacherCategoryIds}
              error={subjectFieldError}
              value={form.categoryId ? [form.categoryId] : []}
              onChange={(ids) => {
                setSubjectFieldError(false)
                setForm((prev) => ({...prev, categoryId: ids[0] ?? ''}))
              }}
              placeholder={t('subjectPlaceholder')}
              triggerClassName={styles.categorySelectTrigger}
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>{t('statusLabel')}</label>
            <SelectUI
              value={form.status ?? 'scheduled'}
              onChange={(v) => setForm((prev) => ({...prev, status: v as CalendarEvent['status']}))}
              options={[
                {value: 'scheduled', label: t('statusScheduled')},
                {value: 'completed', label: t('statusCompleted')},
                {value: 'cancelled', label: t('statusCancelled')},
              ]}
            />
          </div>
        </div>

        {teacherServices && teacherServices.length > 0 && (
          <div className={styles.field}>
            <label className={styles.label}>{t('serviceLabel')} *</label>
            <SelectUI
              error={serviceFieldError}
              value={selectedServiceId}
              onChange={(v) => { setSelectedServiceId(v); setServiceFieldError(false) }}
              options={teacherServices.map(s => ({
                value: s.id,
                label: `${s.title} — ${s.price.toLocaleString()} ${s.currency ?? '₽'} / ${s.duration} мин`,
              }))}
            />
          </div>
        )}

        <div className={styles.field}>
          <label className={styles.label}>{tPlan('additionalNotesLabel')}</label>
          <textarea
            className={styles.textarea}
            placeholder={tPlan('additionalNotesPlaceholder')}
            value={additionalNotes}
            onChange={(e) => setAdditionalNotes(e.target.value)}
            rows={2}
          />
        </div>

        <div className={styles.field}>
          <button
            type='button'
            className={styles.planBtn}
            onClick={handleGeneratePlan}
            disabled={generatingPlan}
          >
            {generatingPlan ? tPlan('generating') : lessonPlan ? tPlan('regenerateButton') : tPlan('button')}
          </button>
          {lessonPlan && (
            <button
              type='button'
              className={styles.viewPlanBtn}
              onClick={() => setPlanModalOpen(true)}
            >
              {tPlan('viewFullPlan')}
            </button>
          )}
        </div>

        <div className={styles.field}>
          <label className={styles.label}>{t('colorLabel')}</label>
          <div className={styles.colorPicker}>
            {COLOR_OPTIONS.map((c) => (
              <button
                key={c}
                type='button'
                className={`${styles.colorDot} ${form.color === c ? styles.colorDotSelected : ''}`}
                style={{background: EVENT_COLORS[c].border}}
                onClick={() => setForm((prev) => ({...prev, color: c}))}
                aria-label={c}
              />
            ))}
          </div>
        </div>

        <div className={styles.field}>
          <label className={styles.label}>{t('descLabel')}</label>
          <textarea
            className={styles.textarea}
            placeholder={t('descPlaceholder')}
            value={form.description}
            onChange={set('description')}
            rows={3}
          />
        </div>
      </div>

      <div className={styles.footer}>
        <button className={styles.btnSecondary} onClick={onClose}>
          {t('cancel')}
        </button>
        <button className={styles.btnPrimary} onClick={handleSave} disabled={generatingPlan}>
          {isEditing ? t('save') : t('create')}
        </button>
      </div>
      </>)}
    </ModalWindowDefault>
    {planModalOpen && (
      <LessonPlanModal
        isOpen
        onClose={() => setPlanModalOpen(false)}
        plan={lessonPlan}
        onSave={setLessonPlan}
      />
    )}
    {insufficientBalance && (
      <InsufficientBalanceModal
        neededCents={insufficientBalance.neededCents}
        availableCents={insufficientBalance.availableCents}
        onClose={() => setInsufficientBalance(null)}
      />
    )}
    </>
  )
}
