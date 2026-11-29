'use client'

import {useState} from 'react'
import {useTranslations} from 'next-intl'
import {CalendarTask} from '@/shared/types/Calendar/calendar.types'
import {DateTimePickerField} from '@/shared/ui/Calendar/DateTimePickerField'

type Schedule = Pick<CalendarTask, 'startDate' | 'dueDate' | 'startTime' | 'endTime'>

interface Props {
  schedule: Schedule
  onChange: (patch: Partial<Schedule>) => void
  idPrefix: string
  rowClassName: string
  fieldClassName: string
  labelClassName: string
}

export function TaskScheduleFields({schedule, onChange, idPrefix, rowClassName, fieldClassName, labelClassName}: Props) {
  const t = useTranslations('calendar.taskModal')
  const {startDate, dueDate, startTime, endTime} = schedule
  const [endChanged, setEndChanged] = useState(() => dueDate !== startDate || endTime !== startTime)

  return (
    <div className={rowClassName}>
      <div className={fieldClassName}>
        <label className={labelClassName} htmlFor={`${idPrefix}-start`}>{t('startDateLabel')}</label>
        <DateTimePickerField
          id={`${idPrefix}-start`}
          date={startDate ?? ''}
          time={startTime}
          allowPast
          onDateChange={value => onChange(endChanged ? {startDate: value} : {startDate: value, dueDate: value})}
          onTimeChange={value => onChange(endChanged ? {startTime: value} : {startTime: value, endTime: value})}
          onClear={() => onChange(endChanged
            ? {startDate: undefined, startTime: undefined}
            : {startDate: undefined, startTime: undefined, dueDate: undefined, endTime: undefined})}
          placeholder={t('startDateLabel')}
        />
      </div>
      <div className={fieldClassName}>
        <label className={labelClassName} htmlFor={`${idPrefix}-end`}>{t('dueDateLabel')}</label>
        <DateTimePickerField
          id={`${idPrefix}-end`}
          date={dueDate ?? ''}
          time={endTime}
          allowPast
          minDate={startDate}
          onDateChange={value => {
            setEndChanged(true)
            onChange({dueDate: value})
          }}
          onTimeChange={value => {
            setEndChanged(true)
            onChange({endTime: value})
          }}
          onClear={() => {
            setEndChanged(true)
            onChange({dueDate: undefined, endTime: undefined})
          }}
          placeholder={t('dueDateLabel')}
        />
      </div>
    </div>
  )
}
