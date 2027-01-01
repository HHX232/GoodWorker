/* eslint-disable @typescript-eslint/no-explicit-any */
'use client'

import {eventStudentIds, isBillableEvent, withEventStudentPayment} from '@/shared/helpers/calendar/eventBilling'
import {formatDateKey} from '@/shared/helpers/calendar/calendar.helpers'
import {TaskRanges, getHomeworkRanges, type CalendarRangeItem, type LinearCalendarIssue} from '@/widgets/Calendar/MonthCalendar/TaskRanges'
import {
  selectCreateModal,
  selectEvents,
  selectSelectedEvent,
  selectSelectedTask,
  selectStudents,
  selectTasks,
  selectVisibleTasks,
  selectWeekDays
} from '@/features/Calendar/selectors/selector'
import {useActions} from '@/features/hooks/store/useActions'
import {useTypedSelector} from '@/features/hooks/store/useTypedSelector'
import {CalendarStudent} from '@/shared/types/Calendar/calendar.types'
import {CalendarEvent, CalendarTask} from '@/shared/types/Calendar/calendar.types'
import {CalendarHeader} from '@/widgets/Calendar/CalendarHeader/CalendarHeader'
import {CalendarContextMenu, CalendarTaskContextMenu} from '@/widgets/Calendar/CalendarTaskContextMenu'
import {CalendarSidebar} from '@/widgets/Calendar/CalendarSidebar/CalendarSidebar'
import {DayCalendar} from '@/widgets/Calendar/DayCalendar/DayCalendar'
import {CalendarCreateModal} from '@/widgets/Calendar/Modals/CalendarCreateModal/CalendarCreateModal'
import {CalendarEventModal} from '@/widgets/Calendar/Modals/CalendarEventModal/CalendarEventModal'
import {GoogleCalendarImportModal} from '@/widgets/Calendar/Modals/GoogleCalendarImportModal/GoogleCalendarImportModal'
import {CalendarTaskCreateModal} from '@/widgets/Calendar/Modals/CalendarTaskCreateModal/CalendarTaskCreateModal'
import {CalendarTaskModal} from '@/widgets/Calendar/Modals/CalendarTaskModal/CalendarTaskModal'
import {PaymentReminderModal} from '@/widgets/Calendar/Modals/PaymentReminderModal/PaymentReminderModal'
import {SubmissionStatusModal, type SubmissionStatus} from '@/widgets/Calendar/Modals/SubmissionStatusModal/SubmissionStatusModal'
import {MonthCalendar} from '@/widgets/Calendar/MonthCalendar/MonthCalendar'
import {WeekCalendar} from '@/widgets/Calendar/WeekCalendar/WeekCalendar'
import {useLocale, useTranslations} from 'next-intl'
import {toast} from 'sonner'
import {useEffect, useMemo, useRef, useState, type MouseEvent} from 'react'
import styles from './CalendarPage.module.scss'

function menuPosition(event: MouseEvent) {
  event.preventDefault()
  event.stopPropagation()
  const target = event.target
  const trigger = target instanceof Element
    ? target.closest('button') ?? event.currentTarget as HTMLElement
    : event.currentTarget as HTMLElement
  const rect = trigger.getBoundingClientRect()
  return {trigger, x: event.clientX || rect.left, y: event.clientY || rect.bottom}
}

export function CalendarPage({ teacherId, isVip = false, linearEnabled = false }: {
  teacherId: string
  isVip?: boolean
  linearEnabled?: boolean
}) {
  const locale = useLocale()
  const tEvent = useTranslations('calendar.eventModal')

  const {
    addEvent,
    addEvents,
    setEvents,
    setTasks,
    setStudents,
    setView,
    updateEvent,
    deleteEvent,
    selectEvent,
    selectTask,
    toggleCalendarTask,
    toggleCalendarTaskArchive,
    updateCalendarTask,
    goToPrevWeek,
    goToNextWeek,
    goToToday,
    openCreateModal,
    closeCreateModal,
    addCalendarTask,
    setCreateTaskModalStatus,
    goToPrevDay,
    goToNextDay,
    goToPrevMonth,
    goToNextMonth,
    setCurrentDate
  } = useActions()
  const weekDays = useTypedSelector(selectWeekDays)
  const events = useTypedSelector(selectEvents)

  const [teacherServices, setTeacherServices] = useState<{id: string; title: string; price: number; duration: number; currency?: string}[]>([])
  const [teacherCategoryIds, setTeacherCategoryIds] = useState<string[]>([])
  const [paymentEventId, setPaymentEventId] = useState<string | null>(null)
  const [studentModalId, setStudentModalId] = useState<string | null>(null)
  const [paymentDueEventIds, setPaymentDueEventIds] = useState<Set<string>>(new Set())

  interface HomeworkCalendarItem {
    id: string
    title: string
    dueAt: string | null
    sendAt: string | null
    href?: string
    assignmentCount: number
  }
  const [homeworks, setHomeworks] = useState<HomeworkCalendarItem[]>([])
  const [fileDeadlines, setFileDeadlines] = useState<SubmissionStatus[]>([])
  const [deadlineStatus, setDeadlineStatus] = useState<SubmissionStatus | null>(null)

  const openedLesson = useRef<string | null>(null)
  const loadedCalendar = useRef<{events: CalendarEvent[]; tasks: CalendarTask[]} | null>(null)
  useEffect(() => {
    const request = new AbortController()
    const options = {signal: request.signal}

    fetch(`/api/teacher/calendar?teacherId=${teacherId}`, options)
      .then((r) => r.json())
      .then((d) => {
        if (request.signal.aborted || !Array.isArray(d.events) || !Array.isArray(d.tasks)) return
        loadedCalendar.current = {events: d.events, tasks: d.tasks}
        setEvents(d.events)
        setTasks(d.tasks)
        // Resolve links only against this freshly authorized calendar, never stale Redux events.
        const lessonId = new URLSearchParams(location.search).get('editEvent')
        const lesson = lessonId && d.events.find((event: CalendarEvent) => event.id === lessonId)
        if (lesson && lessonId !== openedLesson.current) {
          openedLesson.current = lessonId
          setCurrentDate(new Date(lesson.date + 'T12:00').toISOString())
          selectEvent(null)
          openCreateModal({editEventId: lesson.id})
        }
        if (Array.isArray(d.categoryIds)) setTeacherCategoryIds(d.categoryIds)
        if (Array.isArray(d.paymentDueEventIds)) setPaymentDueEventIds(new Set(d.paymentDueEventIds))
      })
      .catch(() => {})

    fetch(`/api/teacher/students?teacherId=${teacherId}`, options)
      .then((r) => r.json())
      .then((d) => {
        if (!request.signal.aborted && Array.isArray(d.students)) setStudents(d.students as CalendarStudent[])
      })
      .catch(() => {})

    fetch(`/api/services?teacherId=${teacherId}&lang=${locale}`, options)
      .then(r => r.json())
      .then(d => {
        if (Array.isArray(d.services)) {
          setTeacherServices(d.services.map((s: {id: string; title: string; price: number; duration: number; currency?: string}) => ({
            id: s.id, title: s.title, price: s.price, duration: s.duration, currency: s.currency,
          })))
        }
      })
      .catch(() => {})

    fetch('/api/homework', options)
      .then(r => r.json())
      .then(d => {
        if (Array.isArray(d.homeworks)) {
          setHomeworks(d.homeworks.map((h: { id: string; title: string; dueAt?: string; sendAt?: string; assignments?: { id: string }[] }) => ({
            id: h.id,
            title: h.title,
            dueAt: h.dueAt ?? null,
            sendAt: h.sendAt ?? null,
            href: `/homework/results/${h.id}`,
            assignmentCount: h.assignments?.length ?? 0,
          })))
        }
      })
      .catch(() => {})

    fetch('/api/tutor-files/deadlines', options)
      .then(r => r.json())
      .then(d => { if (Array.isArray(d.deadlines)) setFileDeadlines(d.deadlines) })
      .catch(() => {})
    return () => request.abort()
  }, [setEvents, setTasks, setStudents, teacherId, locale, setCurrentDate, selectEvent, openCreateModal])

  const tasks = useTypedSelector(selectTasks)
  const visibleTasks = useTypedSelector(selectVisibleTasks)

  // A tutor can go straight back to their profile after saving a linked lesson.
  // Don't discard that explicit save when the normal debounce timer unmounts.
  const saveLinkedEdit = useRef(false)
  useEffect(() => {
    const loaded = loadedCalendar.current
    if (!loaded || (events === loaded.events && tasks === loaded.tasks)) return
    const save = () => {
      fetch(`/api/teacher/calendar?teacherId=${teacherId}`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({events, tasks}),
      }).catch(() => {})
    }
    if (saveLinkedEdit.current) {
      saveLinkedEdit.current = false
      save()
      return
    }
    const saveTimer = setTimeout(save, 1500)
    return () => clearTimeout(saveTimer)
  }, [events, tasks, teacherId])
  const students = useTypedSelector(selectStudents)
  const studentOptions = useMemo(() => students.map(({id, name, schoolGrade, courseNumber}) =>
    ({id, name, schoolGrade, courseNumber})), [students])
  const selectedEvent = useTypedSelector(selectSelectedEvent)
  const selectedTask = useTypedSelector(selectSelectedTask)
  const createModal = useTypedSelector(selectCreateModal)
  const isOpen = useTypedSelector((state) => state.calendar.createTaskIsOpen)
  const view = useTypedSelector((state) => state.calendar.view)

  const intlLocale = locale === 'ru' ? 'ru-RU' : 'en-US'
  const [exporting, setExporting] = useState(false)
  const [importModalOpen, setImportModalOpen] = useState(false)

  const tGoogleImport = useTranslations('calendar.googleImport')

  const handleImportGoogleClick = () => {
    if (!isVip) {
      toast.error(tGoogleImport('vipToast'))
      return
    }
    setImportModalOpen(true)
  }

  const currentDate = weekDays[0] ?? new Date()
  const currentDateRaw = useTypedSelector((state) => state.calendar.currentDate)
  const currentDateObj = new Date(currentDateRaw)
  const [linearFeed, setLinearFeed] = useState<{key: string; issues: LinearCalendarIssue[]; failed: boolean}>()
  const year = currentDateObj.getFullYear()
  const month = currentDateObj.getMonth()
  const linearStart = formatDateKey(view === 'month' ? new Date(year, month, 1) : view === 'week' ? currentDate : currentDateObj)
  const linearEnd = formatDateKey(view === 'month' ? new Date(year, month + 1, 0) : view === 'week' ? weekDays[6] ?? currentDate : currentDateObj)
  const linearKey = new URLSearchParams({teacherId, start: linearStart, end: linearEnd}).toString()
  const linearIssues = linearFeed?.key === linearKey ? linearFeed.issues : []
  const tCalendar = useTranslations('calendar')

  useEffect(() => {
    if (!linearEnabled) return
    let controller: AbortController | undefined
    const refresh = async () => {
      controller?.abort()
      const request = new AbortController()
      controller = request
      try {
        const response = await fetch(`/api/calendar/linear?${linearKey}`, {signal: request.signal})
        if (!response.ok) throw new Error('Linear unavailable')
        const {issues} = await response.json()
        if (!request.signal.aborted) setLinearFeed({key: linearKey, issues, failed: false})
      } catch {
        if (!request.signal.aborted) setLinearFeed({key: linearKey, issues: [], failed: true})
      }
    }
    void refresh()
    window.addEventListener('focus', refresh)
    return () => {
      controller?.abort()
      window.removeEventListener('focus', refresh)
    }
  }, [linearEnabled, linearKey])

  const handleExportPDF = async () => {
    if (exporting) return
    setExporting(true)
    try {
      const [regularBuf, boldBuf] = await Promise.all([
        fetch('/fonts/Roboto-Regular.ttf').then(r => r.arrayBuffer()),
        fetch('/fonts/Roboto-Bold.ttf').then(r => r.arrayBuffer()),
      ])
      const [{ pdf, Font }, { CalendarPDFDoc }] = await Promise.all([
        import('@react-pdf/renderer'),
        import('@/widgets/Calendar/CalendarPDF'),
      ])
      Font.reset()
      Font.register({
        family: 'Roboto',
        fonts: [
          { src: URL.createObjectURL(new Blob([regularBuf], { type: 'font/ttf' })), fontWeight: 400 },
          { src: URL.createObjectURL(new Blob([boldBuf], { type: 'font/ttf' })), fontWeight: 700 },
        ],
      })
      const d = currentDateObj
      const monthLabel = d.toLocaleDateString(intlLocale, {day: 'numeric', month: 'long', year: 'numeric'})
      const blob = await pdf(
        <CalendarPDFDoc events={events} tasks={visibleTasks} monthLabel={monthLabel} />
      ).toBlob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `schedule_${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } finally {
      setExporting(false)
    }
  }
  const handleEditEvent = (event: CalendarEvent) => {
    selectEvent(null)
    openCreateModal({editEventId: event.id})
  }

  const handleDeleteEvent = (id: string) => {
    deleteEvent(id)
    selectEvent(null)
  }

  const handleSaveEvent = (eventData: Omit<CalendarEvent, 'id'> & {id?: string}) => {
    if (eventData.id) {
      saveLinkedEdit.current = openedLesson.current === eventData.id
      updateEvent(eventData as CalendarEvent)
    } else {
      addEvent(eventData)
      // fire-and-forget TG notification
      fetch('/api/teacher/calendar/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: eventData.title,
          date: eventData.date,
          endDate: eventData.endDate,
          startTime: eventData.startTime,
          endTime: eventData.endTime,
          studentName: eventData.studentName,
        }),
      }).catch(() => {})
    }
    closeCreateModal()
  }

  const handleSaveManyEvents = (eventsData: Omit<CalendarEvent, 'id'>[]) => {
    addEvents(eventsData)
    const first = eventsData[0]
    // Single notification for the whole series, not one per occurrence.
    fetch('/api/teacher/calendar/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: first.title,
        date: first.date,
        endDate: first.endDate,
        startTime: first.startTime,
        endTime: first.endTime,
        studentName: first.studentName,
        recurrenceCount: eventsData.length,
      }),
    }).catch(() => {})
    closeCreateModal()
  }

  const closeEvent = () => selectEvent(null)
  const [editTaskImmediately, setEditTaskImmediately] = useState(false)
  const [taskMenu, setTaskMenu] = useState<{id: string; x: number; y: number; trigger: HTMLElement} | null>(null)
  const [eventMenu, setEventMenu] = useState<(ReturnType<typeof menuPosition> & {id: string}) | null>(null)
  const menuTask = tasks.find(task => task.id === taskMenu?.id)
  const menuEvent = events.find(event => event.id === eventMenu?.id)
  const setEventStatus = (id: string, status: NonNullable<CalendarEvent['status']>) => {
    const event = events.find(item => item.id === id)
    if (event) updateEvent({...event, status})
  }
  const openGroupPayment = (id: string) => {
    selectEvent(null)
    setStudentModalId(null)
    setPaymentEventId(id)
  }
  const openEventMenu = (event: MouseEvent, item: CalendarEvent) => {
    setTaskMenu(null)
    setEventMenu({id: item.id, ...menuPosition(event)})
  }
  const closeTask = () => {
    setEditTaskImmediately(false)
    selectTask(null)
  }
  const openTask = (id: string, edit = false) => {
    setTaskMenu(null)
    setEditTaskImmediately(edit)
    selectTask(id)
  }
  const openTaskMenu = (event: MouseEvent, task: CalendarTask) => {
    setEventMenu(null)
    setTaskMenu({id: task.id, ...menuPosition(event)})
  }
  const rangeItems: CalendarRangeItem[] = [
    ...events.flatMap(event => event.endDate && event.endDate > event.date ? [{
      id: `event:${event.id}`,
      title: event.title,
      startDate: event.date,
      endDate: event.endDate,
      kind: event.noteType === 'note' ? 'note' as const : 'event' as const,
      status: event.status,
      timing: event.noteType === 'note' ? undefined : {startTime: event.startTime, endTime: event.endTime},
      onOpen: () => selectEvent(event.id),
      onContextMenu: (mouseEvent: MouseEvent) => openEventMenu(mouseEvent, event),
    }] : []),
    ...getHomeworkRanges(homeworks),
  ]
  const closeCreate = () => closeCreateModal()
  const handlePrev = () => {
    if (view === 'month') goToPrevMonth()
    else if (view === 'day') goToPrevDay()
    else goToPrevWeek()
  }

  const handleNext = () => {
    if (view === 'month') goToNextMonth()
    else if (view === 'day') goToNextDay()
    else goToNextWeek()
  }
  return (
    <div className={styles.layout}>
      <CalendarSidebar
        tasks={tasks}
        students={students}
        onTaskClick={(task) => openTask(task.id)}
        onTaskContextMenu={openTaskMenu}
        onTaskToggle={(id) => toggleCalendarTask(id)}
        onStudentClick={(student) => setStudentModalId(student.id)}
      />

      <div className={styles.main}>
        <CalendarHeader
          view={view}
          onViewChange={setView}
          currentDate={currentDate}
          onPrev={handlePrev}
          onNext={handleNext}
          onToday={goToToday}
          onDateSelect={(d) => {
            setCurrentDate(d.toISOString())
          }}
          onAdd={() => openCreateModal({})}
          onExportPDF={handleExportPDF}
          exporting={exporting}
          onImportGoogle={handleImportGoogleClick}
          isVip={isVip}
        />
        {linearFeed?.key === linearKey && linearFeed.failed && <div role='status'>{tCalendar('linearUnavailable')}</div>}
        {view === 'day' && linearIssues.length > 0 && <TaskRanges dates={[linearStart]} tasks={[]} issues={linearIssues} />}
        {view === 'week' && (
          <WeekCalendar
            weekDays={weekDays}
            events={events}
            tasks={visibleTasks}
            issues={linearIssues}
            onTaskOpen={openTask}
            onTaskContextMenu={openTaskMenu}
            onTaskArchive={toggleCalendarTaskArchive}
            rangeItems={rangeItems}
            onTaskSave={updateCalendarTask}
            onEventContextMenu={openEventMenu}
            onEventClick={(event) => selectEvent(event.id)}
            onCellClick={(date, startTime, endTime, endDate) => openCreateModal({date, startTime, endTime, endDate})}
            onEventUpdate={updateEvent}
            paymentDueEventIds={paymentDueEventIds}
          />
        )}
        {view === 'day' && (
          <DayCalendar
            day={currentDateObj}
            onTaskOpen={openTask}
            onTaskContextMenu={openTaskMenu}
            onTaskArchive={toggleCalendarTaskArchive}
            rangeItems={rangeItems}
            onTaskSave={updateCalendarTask}
            events={events}
            onTaskToggle={toggleCalendarTask}
            tasks={visibleTasks}
            onEventContextMenu={openEventMenu}
            onEventClick={(event) => selectEvent(event.id)}
            onCellClick={(date, startTime, endTime, endDate) => openCreateModal({date, startTime, endTime, endDate})}
            onEventUpdate={updateEvent}
            paymentDueEventIds={paymentDueEventIds}
          />
        )}
        {view === 'month' && (
          <MonthCalendar
            currentDate={currentDateObj}
            events={events}
            tasks={visibleTasks}
            issues={linearIssues}
            onTaskOpen={openTask}
            onTaskContextMenu={openTaskMenu}
            onTaskArchive={toggleCalendarTaskArchive}
            rangeItems={rangeItems}
            onTaskSave={updateCalendarTask}
            homeworks={homeworks}
            fileDeadlines={fileDeadlines.map(d => ({ id: d.folderId, title: `${d.folderName} — ${d.students.filter(s => s.submitted).length}/${d.students.length}`, dueAt: d.deadline }))}
            onEventContextMenu={openEventMenu}
            onEventClick={(event: any) => selectEvent(event.id)}
            onDayClick={(date: any) => openCreateModal({date})}
            onTaskToggle={(id) => toggleCalendarTask(id)}
            onDeadlineClick={item => setDeadlineStatus(fileDeadlines.find(d => d.folderId === item.id) ?? null)}
          />
        )}
      </div>

      {eventMenu && menuEvent && (
        <CalendarContextMenu key={menuEvent.id} {...eventMenu} title={menuEvent.title} onClose={() => setEventMenu(null)}
          actions={[
            {label: tEvent('openEvent'), run: () => {setEventMenu(null); selectEvent(menuEvent.id)}},
            {label: tEvent('edit'), run: () => {setEventMenu(null); handleEditEvent(menuEvent)}},
            ...(menuEvent.noteType !== 'note' ? ([
              ['scheduled', 'statusScheduled'], ['completed', 'statusCompleted'], ['cancelled', 'statusCancelled'],
            ] as const).filter(([status]) => status !== (menuEvent.status ?? 'scheduled')).map(([status, key]) => ({
              label: tEvent(key),
              run: () => {
                setEventMenu(null)
                setEventStatus(menuEvent.id, status)
                eventMenu.trigger.focus()
              },
            })) : []),
            ...(isBillableEvent(menuEvent) && eventStudentIds(menuEvent).length > 1
              ? [{label: tEvent('groupPayment'), run: () => {setEventMenu(null); openGroupPayment(menuEvent.id)}}] : []),
          ]} />
      )}
      <CalendarEventModal
        event={selectedEvent}
        onClose={closeEvent}
        onEdit={handleEditEvent}
        onStatusChange={setEventStatus}
        onViewGroupPayment={openGroupPayment}
        onDelete={handleDeleteEvent}
        onConfirm={(id) => {
          updateEvent({ ...selectedEvent!, id, warning: false })
          selectEvent(null)
        }}
        onViewPayment={(studentId) => { selectEvent(null); setStudentModalId(studentId) }}
        paymentDueEventIds={paymentDueEventIds}
      />

      <PaymentReminderModal
        student={students.find(s => s.id === studentModalId) ?? null}
        groupEvent={events.find(event => event.id === paymentEventId) ?? null}
        studentEvents={studentModalId ? events.filter(e => eventStudentIds(e).includes(studentModalId)) : []}
        onMarkPaid={(eventId, studentId, paid) => {
          const event = events.find(item => item.id === eventId)
          if (event) updateEvent(withEventStudentPayment(event, studentId, paid))
          fetch(`/api/teacher/calendar?teacherId=${teacherId}`)
            .then(response => response.ok ? response.json() : null)
            .then(data => {if (Array.isArray(data?.paymentDueEventIds)) setPaymentDueEventIds(new Set(data.paymentDueEventIds))})
            .catch(() => {})
        }}
        onClose={() => {setStudentModalId(null); setPaymentEventId(null)}}
        onCreateBooking={(studentId) => {
          setStudentModalId(null)
          openCreateModal({initialStudentId: studentId})
        }}
        onEditEvent={(eventId) => {
          setStudentModalId(null)
          openCreateModal({editEventId: eventId})
        }}
      />

      <GoogleCalendarImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        teacherId={teacherId}
        students={students.map(s => ({ id: s.id, name: s.name }))}
        onImported={(newEvents) => {
          newEvents.forEach(e => addEvent(e))
        }}
      />

      <CalendarTaskCreateModal
        isOpen={isOpen}
        onClose={() => {
          setCreateTaskModalStatus(false)
        }}
        onSave={addCalendarTask}
      />

      {taskMenu && menuTask && <CalendarTaskContextMenu
        key={taskMenu.id}
        task={menuTask}
        x={taskMenu.x}
        y={taskMenu.y}
        trigger={taskMenu.trigger}
        onClose={() => setTaskMenu(null)}
        onOpen={() => openTask(menuTask.id)}
        onEdit={() => openTask(menuTask.id, true)}
        onToggle={() => {
          toggleCalendarTask(menuTask.id)
          taskMenu.trigger.focus()
          setTaskMenu(null)
        }}
      />}
      <CalendarTaskModal
        startEditing={editTaskImmediately}
        task={selectedTask}
        onArchive={toggleCalendarTaskArchive}
        onClose={closeTask}
        onToggle={toggleCalendarTask}
        onSave={updateCalendarTask}
      />
      <CalendarCreateModal
        isOpen={createModal.isOpen}
        initialDate={createModal.date}
        initialEndDate={createModal.endDate}
        initialStartTime={createModal.startTime}
        initialEndTime={createModal.endTime}
        editingEvent={createModal.editingEvent}
        onClose={closeCreate}
        onSave={handleSaveEvent}
        onSaveMany={handleSaveManyEvents}
        teacherServices={teacherServices}
        teacherStudents={studentOptions}
        teacherCategoryIds={teacherCategoryIds}
        isVip={isVip}
        initialStudentId={createModal.initialStudentId}
      />

      <SubmissionStatusModal status={deadlineStatus} onClose={() => setDeadlineStatus(null)} />
    </div>
  )
}
