/* eslint-disable @typescript-eslint/no-explicit-any */
'use client'

import {
  selectEvents,
  selectSelectedEvent,
  selectSelectedTask,
  selectTasks,
  selectVisibleTasks,
  selectWeekDays
} from '@/features/Calendar/selectors/selector'
import {useActions} from '@/features/hooks/store/useActions'
import {useTypedSelector} from '@/features/hooks/store/useTypedSelector'
import {CalendarEvent, CalendarStudent} from '@/shared/types/Calendar/calendar.types'
import {CalendarHeader} from '@/widgets/Calendar/CalendarHeader/CalendarHeader'
import {CalendarSidebar} from '@/widgets/Calendar/CalendarSidebar/CalendarSidebar'
import {DayCalendar} from '@/widgets/Calendar/DayCalendar/DayCalendar'
import {CalendarEventModal} from '@/widgets/Calendar/Modals/CalendarEventModal/CalendarEventModal'
import {CalendarTaskCreateModal} from '@/widgets/Calendar/Modals/CalendarTaskCreateModal/CalendarTaskCreateModal'
import {CalendarTaskModal} from '@/widgets/Calendar/Modals/CalendarTaskModal/CalendarTaskModal'
import {GoogleCalendarImportModal} from '@/widgets/Calendar/Modals/GoogleCalendarImportModal/GoogleCalendarImportModal'
import {MonthCalendar} from '@/widgets/Calendar/MonthCalendar/MonthCalendar'
import {getHomeworkRanges, type CalendarRangeItem} from '@/widgets/Calendar/MonthCalendar/TaskRanges'
import {WeekCalendar} from '@/widgets/Calendar/WeekCalendar/WeekCalendar'
import {useLocale, useTranslations} from 'next-intl'
import {useRouter} from 'next/navigation'
import {useEffect, useRef, useState} from 'react'
import {toast} from 'sonner'
import styles from '../CalendarPage/CalendarPage.module.scss'

interface StudentCalendarPageProps {
  isVip?: boolean
  studentId: string
}

export function StudentCalendarPage({isVip = false, studentId}: StudentCalendarPageProps) {
  const tSidebar = useTranslations('calendar.sidebar')
  const tGoogleImport = useTranslations('calendar.googleImport')
  const {
    setEvents,
    setTasks,
    setView,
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
    setCurrentDate,
    addEvent,
  } = useActions()

  const [importModalOpen, setImportModalOpen] = useState(false)

  const handleImportGoogleClick = () => {
    if (!isVip) {
      toast.error(tGoogleImport('vipToast'))
      return
    }
    setImportModalOpen(true)
  }

  const weekDays = useTypedSelector(selectWeekDays)
  const events = useTypedSelector(selectEvents)
  const tasks = useTypedSelector(selectTasks)
  const visibleTasks = useTypedSelector(selectVisibleTasks)
  const selectedEvent = useTypedSelector(selectSelectedEvent)
  const selectedTask = useTypedSelector(selectSelectedTask)
  const isOpen = useTypedSelector((state) => state.calendar.createTaskIsOpen)
  const view = useTypedSelector((state) => state.calendar.view)
  const currentDateRaw = useTypedSelector((state) => state.calendar.currentDate)
  const currentDateObj = new Date(currentDateRaw)

  const locale = useLocale()
  void locale

  interface HomeworkCalItem {
    id: string; title: string; dueAt: string | null; sendAt: string | null; href?: string; status?: string
  }
  interface FileDeadlineItem {
    folderId: string; folderName: string; deadline: string; submitted: boolean; submittedAt: string | null; late: boolean
  }

  const router = useRouter()
  const [teachers, setTeachers] = useState<CalendarStudent[]>([])
  const [homeworks, setHomeworks] = useState<HomeworkCalItem[]>([])
  const paymentDueEventIds = new Set(events.filter(event => event.paymentDue).map(event => event.id))
  const rangeItems: CalendarRangeItem[] = [
    ...events.flatMap(event => event.endDate && event.endDate > event.date ? [{
      id: `event:${event.id}`, title: event.title, startDate: event.date, endDate: event.endDate,
      kind: 'event' as const,
      status: event.status,
      timing: {startTime:event.startTime,endTime:event.endTime},
      onOpen: () => selectEvent(event.id),
    }] : []),
    ...getHomeworkRanges(homeworks),
  ]
  const [fileDeadlines, setFileDeadlines] = useState<FileDeadlineItem[]>([])

  const loaded = useRef(false)
  useEffect(() => {
    if (loaded.current) return
    loaded.current = true

    fetch('/api/student/calendar')
      .then(r => r.json())
      .then(d => {
        if (Array.isArray(d.events)) {
          setEvents(d.events)
          const lessonId = new URLSearchParams(location.search).get('event')
          const lesson = lessonId && d.events.find((event: CalendarEvent) => event.id === lessonId)
          if (lesson) {
            setCurrentDate(new Date(lesson.date + 'T12:00').toISOString())
            selectEvent(lesson.id)
          }
        }
        if (Array.isArray(d.tasks) && d.tasks.length > 0) setTasks(d.tasks)
        if (Array.isArray(d.teachers)) setTeachers(d.teachers)
      })
      .catch(() => {})

    fetch('/api/homework/mine')
      .then(r => r.json())
      .then(d => { if (Array.isArray(d.homeworks)) setHomeworks(d.homeworks) })
      .catch(() => {})

    fetch('/api/tutor-files/deadlines/mine')
      .then(r => r.json())
      .then(d => { if (Array.isArray(d.deadlines)) setFileDeadlines(d.deadlines) })
      .catch(() => {})
  }, [setEvents, setTasks, setCurrentDate, selectEvent])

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
        students={teachers}
        onTaskClick={(task) => selectTask(task.id)}
        onTaskToggle={(id) => toggleCalendarTask(id)}
        peopleLabel={tSidebar('teachers')}
      />

      <div className={styles.main}>
        <CalendarHeader
          view={view}
          onViewChange={setView}
          currentDate={weekDays[0] ?? new Date()}
          onPrev={handlePrev}
          onNext={handleNext}
          onToday={goToToday}
          onDateSelect={(d) => setCurrentDate(d.toISOString())}
          onAdd={() => setCreateTaskModalStatus(true)}
          exporting={false}
          onImportGoogle={handleImportGoogleClick}
          isVip={isVip}
        />
        {view === 'week' && (
          <WeekCalendar
            weekDays={weekDays}
            events={events}
            tasks={visibleTasks}
            rangeItems={rangeItems}
            onTaskOpen={selectTask}
            onTaskArchive={toggleCalendarTaskArchive}
            onTaskSave={updateCalendarTask}
            onEventClick={(event) => selectEvent(event.id)}
            onCellClick={() => setCreateTaskModalStatus(true)}
            paymentDueEventIds={paymentDueEventIds}
          />
        )}
        {view === 'day' && (
          <DayCalendar
            day={currentDateObj}
            onTaskOpen={selectTask}
            onTaskArchive={toggleCalendarTaskArchive}
            rangeItems={rangeItems}
            onTaskSave={updateCalendarTask}
            events={events}
            onTaskToggle={toggleCalendarTask}
            tasks={visibleTasks}
            onEventClick={(event) => selectEvent(event.id)}
            onCellClick={() => setCreateTaskModalStatus(true)}
            paymentDueEventIds={paymentDueEventIds}
          />
        )}
        {view === 'month' && (
          <MonthCalendar
            currentDate={currentDateObj}
            onTaskOpen={selectTask}
            onTaskArchive={toggleCalendarTaskArchive}
            onTaskSave={updateCalendarTask}
            rangeItems={rangeItems}
            events={events}
            tasks={visibleTasks}
            homeworks={homeworks}
            fileDeadlines={fileDeadlines.map(d => ({ id: d.folderId, title: d.submitted ? `✓ ${d.folderName}` : d.folderName, dueAt: d.deadline }))}
            onEventClick={(event: any) => selectEvent(event.id)}
            onDayClick={() => setCreateTaskModalStatus(true)}
            onTaskToggle={(id) => toggleCalendarTask(id)}
            onDeadlineClick={item => router.push(`/files?folder=${item.id}`)}
          />
        )}
      </div>

      <CalendarEventModal
        event={selectedEvent}
        onClose={() => selectEvent(null)}
        readOnly
      />

      <CalendarTaskCreateModal
        isOpen={isOpen}
        onClose={() => setCreateTaskModalStatus(false)}
        onSave={addCalendarTask}
      />

      <CalendarTaskModal
        task={selectedTask}
        onArchive={toggleCalendarTaskArchive}
        onClose={() => selectTask(null)}
        onToggle={toggleCalendarTask}
        onSave={updateCalendarTask}
      />

      <GoogleCalendarImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        teacherId={studentId}
        students={[]}
        onImported={(newEvents) => {
          newEvents.forEach((e) => addEvent(e))
        }}
      />
    </div>
  )
}
