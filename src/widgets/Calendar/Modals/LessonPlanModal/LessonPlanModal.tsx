'use client'

import ModalWindowDefault from '@/shared/ui/Modals/ModalWindowDefault/ModalWindowDefault'
import {EditableStep, LessonPlanSteps, StepStatus} from '@/shared/ui/base/LessonPlanSteps/LessonPlanSteps'
import {LessonPlan, LessonPlanStep} from '@/shared/types/Calendar/calendar.types'
import {useTranslations} from 'next-intl'
import Link from 'next/link'
import {useEffect, useState, type ReactNode} from 'react'
import {toast} from 'sonner'
import {InsufficientBalanceModal} from '@/widgets/Wallet/InsufficientBalanceModal/InsufficientBalanceModal'
import {formatCents} from '@/widgets/Wallet/useTopUpForm'
import styles from './LessonPlanModal.module.scss'

interface LessonPlanModalProps {
  isOpen: boolean
  onClose: () => void
  plan: LessonPlan | null
  /** Вернёт false (или Promise<false>) — сохранить не удалось, правки остаются несохранёнными. */
  onSave?: (plan: LessonPlan) => void | boolean | Promise<void | boolean>
  /** Только просмотр (ученик): без ИИ-правки и сохранения, шаги не редактируются. */
  readOnly?: boolean
  /** Строка над заголовком вместо предмета плана (дата, время, собеседник). */
  eyebrow?: ReactNode
  /** Переходы под планом: ссылка или действие. */
  actions?: LessonPlanAction[]
  /** Плана нет: модалка всё равно открывается с этим текстом и переходами. */
  emptyText?: string
  /** Плана нет — кнопка «создать план» (ИИ) с полем пожеланий; locked — показать метку VIP. */
  onCreate?: (notes: string) => Promise<unknown>
  createLocked?: boolean
}

export interface LessonPlanAction {
  label: string
  icon?: ReactNode
  href?: string
  onClick?: () => void
}

function Actions({actions}: {actions?: LessonPlanAction[]}) {
  if (!actions?.length) return null
  return (
    <div className={styles.actions}>
      {actions.map((a) => a.href ? (
        <Link key={a.label} href={a.href} className={styles.btnSecondary}>{a.icon}{a.label}</Link>
      ) : (
        <button key={a.label} type='button' className={styles.btnSecondary} onClick={a.onClick}>{a.icon}{a.label}</button>
      ))}
    </div>
  )
}

function planToSteps(plan: LessonPlan): EditableStep[] {
  let n = 0
  const id = () => `step-${n++}`
  return [
    ...plan.reviewSteps.map((s) => ({id: id(), title: s.title, description: s.description, recommendation: s.recommendation ?? '', status: (s.status ?? 'success') as StepStatus})),
    ...plan.activeSteps.map((s) => ({id: id(), title: s.title, description: s.description, recommendation: '', status: 'active' as StepStatus})),
    ...plan.upcomingSteps.map((s) => ({id: id(), title: s.title, description: s.description, recommendation: '', status: 'upcoming' as StepStatus})),
  ]
}

function stepsToPlan(steps: EditableStep[], base: LessonPlan): LessonPlan {
  const strip = (s: EditableStep): LessonPlanStep => ({title: s.title, description: s.description})
  return {
    ...base,
    reviewSteps: steps.filter((s) => s.status === 'success' || s.status === 'error')
      .map((s) => ({...strip(s), status: s.status, recommendation: s.recommendation || undefined})),
    activeSteps: steps.filter((s) => s.status === 'active').map(strip),
    upcomingSteps: steps.filter((s) => s.status === 'upcoming').map(strip),
  }
}

export function LessonPlanModal({isOpen, onClose, plan, onSave, readOnly, eyebrow, actions, emptyText, onCreate, createLocked}: LessonPlanModalProps) {
  const t = useTranslations('calendar.lessonPlan')
  const [steps, setSteps] = useState<EditableStep[]>([])
  const [dirty, setDirty] = useState(false)
  const [aiEditOpen, setAiEditOpen] = useState(false)
  const [aiInstructions, setAiInstructions] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [createNotes, setCreateNotes] = useState('')
  const [creating, setCreating] = useState(false)
  const [insufficientBalance, setInsufficientBalance] = useState<{neededCents: number; availableCents: number} | null>(null)

  useEffect(() => {
    if (plan) {
      setSteps(planToSteps(plan))
      setDirty(false)
      setAiEditOpen(false)
      setAiInstructions('')
    }
  }, [plan])

  const header = (
    <div className={styles.headerLeft}>
      <div className={styles.eyebrow}>{eyebrow ?? plan?.subject}</div>
      <div className={styles.title}>{t('modalTitle')}</div>
    </div>
  )

  if (!plan) {
    if (!emptyText) return null
    return (
      <ModalWindowDefault isOpen={isOpen} onClose={onClose} additionalTitle={header}>
        <div className={styles.body}>
          <p className={styles.empty}>{emptyText}</p>
          {onCreate && (
            <div className={styles.create}>
              <label className={styles.createLabel} htmlFor='lp-notes'>{t('additionalNotesLabel')}</label>
              <textarea
                id='lp-notes'
                className={styles.aiEditInput}
                rows={3}
                value={createNotes}
                onChange={(e) => setCreateNotes(e.target.value)}
                placeholder={t('additionalNotesPlaceholder')}
              />
              <button
                type='button'
                className={styles.btnPrimary}
                disabled={creating}
                onClick={async () => {
                  setCreating(true)
                  try { await onCreate(createNotes) } finally { setCreating(false) }
                }}
              >
                {creating ? t('generating') : t('button')}
                {createLocked && <span className={styles.vipBadge}>{t('vipBadge')}</span>}
              </button>
            </div>
          )}
        </div>
        {actions?.length ? <div className={styles.footer}><Actions actions={actions} /></div> : null}
      </ModalWindowDefault>
    )
  }

  const handleChangeSteps = (next: EditableStep[]) => {
    setSteps(next)
    setDirty(true)
  }

  const handleSave = async () => {
    const ok = await onSave?.(stepsToPlan(steps, plan))
    if (ok !== false) setDirty(false)
  }

  const handleAiEdit = async () => {
    if (!aiInstructions.trim()) return
    setAiLoading(true)
    try {
      const currentPlan = stepsToPlan(steps, plan)
      const res = await fetch('/api/teacher/lesson-plan/revise', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({plan: currentPlan, instructions: aiInstructions.trim()}),
      })
      const data = await res.json()
      if (!res.ok) {
        if (res.status === 402 && data.error === 'INSUFFICIENT_BALANCE') {
          setInsufficientBalance({neededCents: data.neededCents, availableCents: data.availableCents})
          return
        }
        throw new Error(data.error ?? 'failed')
      }
      if (data.chargedCents > 0) {
        toast.success(t('chargedToast', {amount: formatCents(data.chargedCents)}))
      }
      setSteps(planToSteps(data as LessonPlan))
      setDirty(true)
      setAiEditOpen(false)
      setAiInstructions('')
    } catch {
      toast.error(t('aiEditError'))
    } finally {
      setAiLoading(false)
    }
  }

  if (readOnly) {
    return (
      <ModalWindowDefault isOpen={isOpen} onClose={onClose} additionalTitle={header}>
        <div className={styles.body}>
          <LessonPlanSteps
            sections={[
              {label: t('sectionReview'), steps: plan.reviewSteps.map((s) => ({...s, status: s.status ?? 'success'}))},
              {label: t('sectionActive'), steps: plan.activeSteps.map((s) => ({...s, status: 'active' as const}))},
              {label: t('sectionUpcoming'), steps: plan.upcomingSteps.map((s) => ({...s, status: 'upcoming' as const}))},
            ].filter((s) => s.steps.length > 0)}
          />
        </div>
        {actions?.length ? <div className={styles.footer}><Actions actions={actions} /></div> : null}
      </ModalWindowDefault>
    )
  }

  return (
    <ModalWindowDefault isOpen={isOpen} onClose={onClose} additionalTitle={header}>
      <div className={styles.body}>
        <LessonPlanSteps
          editable
          steps={steps}
          onChange={handleChangeSteps}
          bucketLabels={{review: t('sectionReview'), active: t('sectionActive'), upcoming: t('sectionUpcoming')}}
          addLabel={t('addStep')}
        />
      </div>

      <div className={styles.footer}>
        <Actions actions={actions} />
        <div className={styles.footerRow}>
          <button type='button' className={styles.btnSecondary} onClick={() => setAiEditOpen((v) => !v)}>
            {t('aiEditButton')}
          </button>
          {dirty && (
            <button className={styles.btnPrimary} onClick={handleSave}>
              {t('saveChanges')}
            </button>
          )}
        </div>
        {aiEditOpen && (
          <div className={styles.aiEditRow}>
            <input
              className={styles.aiEditInput}
              value={aiInstructions}
              onChange={(e) => setAiInstructions(e.target.value)}
              placeholder={t('aiEditPlaceholder')}
              onKeyDown={(e) => e.key === 'Enter' && handleAiEdit()}
              autoFocus
            />
            <button
              type='button'
              className={styles.btnPrimary}
              onClick={handleAiEdit}
              disabled={aiLoading || !aiInstructions.trim()}
            >
              {aiLoading ? t('aiEditLoading') : t('aiEditSubmit')}
            </button>
          </div>
        )}
      </div>
      {insufficientBalance && (
        <InsufficientBalanceModal
          neededCents={insufficientBalance.neededCents}
          availableCents={insufficientBalance.availableCents}
          onClose={() => setInsufficientBalance(null)}
        />
      )}
    </ModalWindowDefault>
  )
}
