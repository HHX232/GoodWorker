export type CalendarEventColor = 'purple' | 'teal' | 'pink' | 'amber' | 'blue' | 'coral'

export interface CalendarChecklistItem {
  id: string
  text: string
  completed: boolean
}

export interface LessonPlanStep {
  title: string
  description: string
  status?: 'success' | 'error' | 'active' | 'upcoming'
  recommendation?: string
}

export interface LessonPlan {
  subject: string
  summary: string
  reviewSteps: LessonPlanStep[]
  activeSteps: LessonPlanStep[]
  upcomingSteps: LessonPlanStep[]
  generatedAt: string
}

export interface CalendarEvent {
  id: string
  title: string
  startTime: string
  endTime: string
  date: string
  endDate?: string
  color: CalendarEventColor
  studentId?: string
  studentName?: string
  studentIds?: string[]
  studentNames?: string[]
  teacherName?: string
  teacherId?: string
  subject?: string
  categoryId?: string
  description?: string
  status?: 'scheduled' | 'completed' | 'cancelled'
  fromTeacher?: boolean
  serviceId?: string
  serviceTitle?: string
  servicePrice?: number
  serviceCurrency?: string
  serviceDurationMinutes?: number
  durationMinutes?: number
  /** Payment received for this lesson — see PaymentReminderModal / eventBilling.ts */
  paid?: boolean
  paidStudentIds?: string[]
  paymentDue?: {amount: number; currency: string}
  warning?: boolean
  noteType?: 'event' | 'note'
  lessonPlan?: LessonPlan
  recurrenceId?: string
  recurrenceRule?: {
    freq: 'daily' | 'weekly' | 'monthly'
    interval: number
    byWeekday?: number[]
    count?: number
    until?: string
  }
}

export interface CalendarTask {
  id: string
  title: string
  description?: string
  startDate?: string
  dueDate?: string
  startTime?: string
  endTime?: string
  category?: string
  priority?: 'low' | 'medium' | 'high'
  completed: boolean
  archived?: boolean
  checklistItems?: CalendarChecklistItem[]
}

export interface CalendarStudent {
  id: string
  name: string
  initials: string
  subject: string
  avatarColor: string
  avatarTextColor: string
  schoolGrade?: number | null
  courseNumber?: number | null
}

export type CalendarView = 'week' | 'day' | 'month'
