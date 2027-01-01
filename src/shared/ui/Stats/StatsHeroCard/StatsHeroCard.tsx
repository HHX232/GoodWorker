'use client'
import Image from 'next/image'
import {useSearchParams} from 'next/navigation'
import {useRef, useState} from 'react'
import {toast} from 'sonner'
import {useLocale, useTranslations} from 'next-intl'

import styles from './StatsHeroCard.module.scss'
import {Receipt} from '@/shared/types/Receipt/receipt.types'
import ModalWindowDefault from '../../Modals/ModalWindowDefault/ModalWindowDefault'
import {ReceiptFullPreview} from '../Receipt/ReceiptFullPreview'
import {ReceiptMiniPreview} from '../Receipt/ReceiptMiniPreview'
import {getDisplayName} from '@/shared/utils/transliterate'

interface TeacherInfo {
  name: string
  avatarUrl?: string | null
}

type ListTab = 'current' | 'upcoming'
type ModalState = {type: 'none'} | {type: 'list'; tab: ListTab} | {type: 'receipt'; receipt: Receipt; tab: ListTab}

const EMPTY_FILTERS = {student: '', status: '', currency: '', min: '', max: ''}
type Filters = typeof EMPTY_FILTERS

function ReceiptsListContent({
  tab, onTabChange, receipts, upcomingReceipts, onSelect, filters, onFiltersChange, t,
}: {
  tab: ListTab
  onTabChange: (tab: ListTab) => void
  receipts: Receipt[]
  upcomingReceipts: Receipt[]
  onSelect: (r: Receipt) => void
  filters: Filters
  onFiltersChange: (filters: Filters) => void
  t: ReturnType<typeof useTranslations>
}) {
  const allReceipts = [...receipts, ...upcomingReceipts]
  const students = new Map(allReceipts.map(r => [r.studentId, r.studentName]))
  const currencies = [...new Set(allReceipts.map(r => r.currency))].sort()
  const active = tab === 'current' ? receipts : upcomingReceipts
  const visible = active.filter(r =>
    (!filters.student || r.studentId === filters.student) &&
    (!filters.status || r.status === filters.status) &&
    (!filters.currency || r.currency === filters.currency) &&
    (filters.min === '' || r.amount >= Number(filters.min)) &&
    (filters.max === '' || r.amount <= Number(filters.max)),
  )
  const amountAvailable = currencies.length < 2 || !!filters.currency
  const setFilter = (key: keyof Filters, value: string) => onFiltersChange(key === 'currency' ? {...filters, currency: value, min: '', max: ''} : {...filters, [key]: value})

  return (
    <div className={styles.list_grid_container}>
      <div className={styles.list_tabs}>
        <button
          type='button'
          className={`${styles.list_tab} ${tab === 'current' ? styles.list_tab_active : ''}`}
          aria-pressed={tab === 'current'}
          onClick={() => onTabChange('current')}
        >
          {t('tabCurrent')}
        </button>
        <button
          type='button'
          className={`${styles.list_tab} ${tab === 'upcoming' ? styles.list_tab_active : ''}`}
          aria-pressed={tab === 'upcoming'}
          onClick={() => onTabChange('upcoming')}
        >
          {t('tabUpcoming')} {upcomingReceipts.length > 0 && `(${upcomingReceipts.length})`}
        </button>
      </div>

      {allReceipts.length > 0 && (
        <div className={styles.receipt_filters}>
          <label>
            <span>{t('filterStudent')}</span>
            <select value={filters.student} onChange={event => setFilter('student', event.target.value)}>
              <option value=''>{t('filterAll')}</option>
              {filters.student && !students.has(filters.student) && (
                <option value={filters.student}>{t('noReceipts')}</option>
              )}
              {[...students].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <label>
            <span>{t('filterStatus')}</span>
            <select value={filters.status} onChange={event => setFilter('status', event.target.value)}>
              <option value=''>{t('filterAll')}</option>
              {(['paid', 'unpaid', 'planned'] as const).map(status =>
                <option key={status} value={status}>{t(`status_${status}`)}</option>)}
            </select>
          </label>
          <label>
            <span>{t('filterCurrency')}</span>
            <select value={filters.currency} onChange={event => setFilter('currency', event.target.value)}>
              <option value=''>{t('filterAll')}</option>
              {currencies.map(currency => <option key={currency} value={currency}>{currency}</option>)}
            </select>
          </label>
          {(['min', 'max'] as const).map(key => (
            <label key={key}>
              <span>{t(key === 'min' ? 'filterMin' : 'filterMax')}</span>
              <input type='number' min={0} step='any' inputMode='decimal' value={filters[key]}
                disabled={!amountAvailable} placeholder={amountAvailable ? undefined : t('filterCurrency')}
                onChange={event => setFilter(key, event.target.value)} />
            </label>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <p className={styles.list_empty}>{t(active.length ? 'noMatchingReceipts' : 'noReceipts')}</p>
      ) : (
        <div className={styles.list_grid}>
          {visible.map(r => (
            <div key={r.id}>
              <ReceiptMiniPreview receipt={r} onClick={() => onSelect(r)} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function StatsHeroCard({
  extraClass, teacher, receipts = [], upcomingReceipts = [], unpaidSummary, onReceiptChange,
}: {
  extraClass?: string
  teacher?: TeacherInfo
  receipts?: Receipt[]
  upcomingReceipts?: Receipt[]
  unpaidSummary?: {count: number; totals: {currency: string; amount: number}[]}
  onReceiptChange?: () => Promise<void>
}) {
  const params = useSearchParams()
  const receiptsRequested = params.get('receipts') === '1'
  const student = receiptsRequested ? params.get('student') ?? '' : ''
  const [modal, setModal] = useState<ModalState>(() => {
    if (!receiptsRequested) return {type: 'none'}
    const matches = (receipt: Receipt) => !student || receipt.studentId === student
    const upcoming = !receipts.some(matches) && upcomingReceipts.some(matches)
    return {type: 'list', tab: upcoming ? 'upcoming' : 'current'}
  })
  const [filters, setFilters] = useState<Filters>({...EMPTY_FILTERS, student})
  const [paymentBusy, setPaymentBusy] = useState(false)
  const [refreshNeeded, setRefreshNeeded] = useState(false)
  const paymentRunning = useRef(false)
  const locale = useLocale()
  const t = useTranslations('statsPage.heroCard')

  const rawName = teacher?.name ?? t('teacher')
  const displayName = getDisplayName(rawName, locale)
  const displayAvatar = teacher?.avatarUrl ?? null

  const all = [...receipts, ...upcomingReceipts]
  const unpaid = all.filter(receipt => receipt.status === 'unpaid')
  const unpaidAmounts = new Map<string, number>()
  for (const receipt of unpaid) {
    unpaidAmounts.set(receipt.currency, (unpaidAmounts.get(receipt.currency) ?? 0) + receipt.amount)
  }

  const unpaidCount = unpaidSummary?.count ?? unpaid.length
  const unpaidTotals = unpaidSummary?.totals ?? [...unpaidAmounts].map(([currency, amount]) => ({currency, amount}))

  const isOpen = modal.type !== 'none'
  const closeAll = () => setModal({type: 'none'})
  const openList = (tab: ListTab, status = '') => {
    setFilters({...EMPTY_FILTERS, status})
    setModal({type: 'list', tab})
  }
  const openReceipt = (receipt: Receipt) => setModal({type: 'receipt', receipt, tab: modal.type === 'list' ? modal.tab : 'current'})
  const backToList = () => setModal({type: 'list', tab: modal.type === 'receipt' ? modal.tab : 'current'})
  const selected = modal.type === 'receipt'
    ? all.find(receipt => receipt.id === modal.receipt.id) ?? modal.receipt
    : undefined

  const updatePayment = async () => {
    if (!selected?.paymentId || !onReceiptChange || paymentRunning.current) return
    paymentRunning.current = true
    setPaymentBusy(true)
    try {
      if (!refreshNeeded) {
        const paid = selected.status !== 'paid'
        const response = await fetch('/api/teacher/payment-reminder/summary', {
          method: 'PATCH',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({bookingId: selected.paymentId, studentId: selected.studentId, paid}),
        }).catch(() => null)
        if (!response?.ok) {
          toast.error(t('paymentSaveError'))
          return
        }
        setModal(current => current.type === 'receipt' && current.receipt.id === selected.id
          ? {...current, receipt: {...selected, status: paid ? 'paid' : 'unpaid'}}
          : current)
      }
      try {
        await onReceiptChange()
        setRefreshNeeded(false)
      } catch {
        setRefreshNeeded(true)
        toast.error(t('paymentRefreshError'))
      }
    } finally {
      paymentRunning.current = false
      setPaymentBusy(false)
    }
  }

  const modalTitle =
    modal.type === 'list'
      ? t('receiptsCount', {count: modal.tab === 'current' ? receipts.length : upcomingReceipts.length})
      : modal.type === 'receipt'
      ? modal.receipt.subject
      : ''

  return (
    <>
      <div className={`${styles.avatar_card} ${extraClass ?? ''}`}>
        <div className={styles.avatar_img_wrap}>
          {displayAvatar ? (
            <Image
              width={300}
              height={300}
              src={displayAvatar}
              alt={displayName}
              className={styles.avatar_img}
            />
          ) : (
            <div className={styles.avatar_img} style={{background: '#f0f0f0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 64, color: '#ccc'}}>
              {displayName.charAt(0)}
            </div>
          )}
          <div className={styles.blur_box}>
            <div className={styles.left_name_text}>
              <h2 className={styles.avatar_name}>{displayName}</h2>
              <span>{t('teacher')}</span>
            </div>
          </div>
        </div>

        <div className={styles.avatar_info}>
          <h2>{t('receipts')}</h2>
          {receipts.length === 0 ? (
            <p className={styles.no_receipts_hint}>{t('noReceipts')}</p>
          ) : (
            <div className={styles.receipts_row}>
              {receipts.slice(0, 2).map((r) => (
                <button key={r.id} type='button' className={styles.receipt_mini} onClick={() => openReceipt(r)}>
                  <p className={styles.rm_date}>{r.date ? r.date.slice(0, 6) : ''}</p>
                  <p className={styles.rm_subj}>{r.subject}</p>
                  <p className={styles.rm_amt}>
                    {r.amount.toLocaleString('ru')} {r.currency}
                  </p>
                </button>
              ))}

              <button type='button' className={styles.arrow_btn} onClick={() => openList('current')} aria-label={t('allReceipts')}>
                <svg viewBox='0 0 13 13' fill='none'>
                  <path
                    d='M2 6.5h9M7.5 3 11 6.5 7.5 10'
                    stroke='currentColor'
                    strokeWidth='1.3'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                  />
                </svg>
              </button>
            </div>
          )}

          {upcomingReceipts.length > 0 && (
            <button type='button' className={styles.upcoming_link} onClick={() => openList('upcoming')}>
              {t('upcomingHint', {count: upcomingReceipts.length})}
            </button>
          )}

          {unpaidCount > 0 && (
            <button type='button' className={styles.unpaid_summary} onClick={() => openList('current', 'unpaid')}>
              <strong>{t('unpaidCount', {count: unpaidCount})}</strong>
              <span>{unpaidTotals.map(({currency, amount}) => `${amount.toLocaleString(locale, {maximumFractionDigits: 2})} ${currency}`).join(' · ')}</span>
            </button>
          )}

          <div className={styles.review_box}>
            <span className={styles.avatar_reviews}>{t('profile')}</span>
            <div className={styles.avatar_badge}>★ 5.0</div>
          </div>
        </div>
      </div>

      <ModalWindowDefault
        isOpen={isOpen}
        extraClass={styles.extra_modal}
        onClose={closeAll}
        additionalTitle={<p className={styles.modal_title}>{modalTitle}</p>}
      >
        {modal.type === 'list' && (
          <ReceiptsListContent
            tab={modal.tab}
            onTabChange={(tab) => setModal({type: 'list', tab})}
            receipts={receipts}
            upcomingReceipts={upcomingReceipts}
            onSelect={openReceipt}
            filters={filters}
            onFiltersChange={setFilters}
            t={t}
          />
        )}
        {selected && (
          <ReceiptFullPreview receipt={selected} onBack={backToList}
            paymentAction={selected.paymentId && onReceiptChange ? {
              label: t(paymentBusy ? 'paymentSaving' : refreshNeeded ? 'paymentRetry' : selected.status === 'paid' ? 'markUnpaid' : 'markPaid'),
              disabled: paymentBusy,
              onClick: updatePayment,
            } : undefined} />
        )}
      </ModalWindowDefault>
    </>
  )
}

export default StatsHeroCard
