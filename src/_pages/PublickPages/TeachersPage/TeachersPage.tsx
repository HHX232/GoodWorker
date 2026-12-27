'use client'

import Link from 'next/link'
import {ArrowLeft, Globe2, SlidersHorizontal, ChevronDown} from 'lucide-react'
import {sendSiteActivity} from '@/shared/lib/sendSiteActivity'
import TeacherService, {ITeacherListItem, ITeachersQuery, ITeachersResponse} from '@/features/services/TeacherService.service'
import {useCategories} from '@/shared/ui/inputs/CategorySelect/CategorySelect'
import {FlagIcon} from '@/shared/ui/FlagIcon/FlagIcon'
import {TEACHER_LANGUAGES} from '@/shared/ui/inputs/LanguageSelect/LanguageSelect'
import {PriceStepperUI} from '@/shared/ui/inputs/PriceStepperUI/PriceStepperUI'
import TeacherCard from '@/shared/ui/Teacher/TeacherCard/TeacherCard'
import {NavBar} from '@/widgets/BaseUI'
import {SelectUI} from '@/shared/ui/inputs/SelectUI/SelectUI'
import {useCatalogBooking} from './CatalogBooking'
import {useLocale, useTranslations} from 'next-intl'
import {useCallback, useEffect, useRef, useState} from 'react'
import {useRouter, useSearchParams} from 'next/navigation'
import {toast} from 'sonner'
import styles from './TeachersPage.module.scss'

const TOAST_ID = 'catalog-teachers-error'

async function withRetry<T>(fn: () => Promise<T>, retries = 2, delay = 2000): Promise<T> {
  try {
    return await fn()
  } catch (err) {
    if (retries <= 0) throw err
    await new Promise((r) => setTimeout(r, delay))
    return withRetry(fn, retries - 1, delay * 2)
  }
}

interface Props {
  studyHeader?: boolean
  subject?: {slug: string; title: string}
  initialData: ITeachersResponse
}

function TeachersPage({initialData, subject, studyHeader}: Props) {
  const t = useTranslations('TeachersPage')
  const searchParams = useSearchParams()
  const {data: categories = []} = useCategories(useLocale())
  const quickSubjects = categories.filter(c => !c.parentId)
  const [teachers, setTeachers] = useState<ITeacherListItem[]>(initialData.teachers)
  const [page, setPage] = useState(1)
  const [canLoadMore, setCanLoadMore] = useState(
    initialData.pagination.page < initialData.pagination.totalPages
  )
  const [isLoading, setIsLoading] = useState(false)

  const [search, setSearch] = useState(searchParams.get('q') ?? '')
  const router = useRouter()
  const [categoryIds, setCategoryIds] = useState<string[]>(() => subject ? [] : searchParams.getAll('categoryId'))
  const [languages, setLanguages] = useState<string[]>([])
  const [maxPrice, setMaxPrice] = useState(0)

  const booking = useCatalogBooking(maxPrice)
  const toggleSubject = (id: string) => {
    if (subject) return router.push('/teachers?categoryId=' + encodeURIComponent(id))
    setCategoryIds(ids => ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id])
  }
  const [filtersOpen, setFiltersOpen] = useState(!subject)
  const filterCount = [search.trim(), categoryIds.length, languages.length, maxPrice].filter(Boolean).length
  const sentinelRef = useRef<HTMLDivElement>(null)
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const currentQuery = useRef<ITeachersQuery>({subject: subject?.slug})

  const request = useRef(0)
  const fetchTeachers = useCallback(async (query: ITeachersQuery, append = false) => {
    const ticket = ++request.current
    setIsLoading(true)
    try {
      const res = await withRetry(() => TeacherService.getList(query))
      if (ticket !== request.current) return
      if (append) {
        setTeachers((prev) => [...prev, ...res.teachers])
      } else {
        setTeachers(res.teachers)
      }
      setPage(res.pagination.page)
      setCanLoadMore(res.pagination.page < res.pagination.totalPages)
      toast.dismiss(TOAST_ID)
    } catch {
      if (ticket === request.current) toast.error(t('loadFailed'), {id: TOAST_ID, duration: 6000})
    } finally {
      if (ticket === request.current) setIsLoading(false)
    }
  }, [t])

  useEffect(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current)
    searchTimer.current = setTimeout(() => {
      const query: ITeachersQuery = {
        page: 1,
        search: search || undefined,
        subject: subject?.slug,
        categoryIds,
        languages: languages.length ? languages : undefined,
        maxPrice: maxPrice > 0 ? maxPrice : undefined
      }
      currentQuery.current = query
      fetchTeachers(query, false)
    }, 350)

    return () => {
      if (searchTimer.current) clearTimeout(searchTimer.current)
    }
  }, [subject, search, categoryIds, languages, maxPrice, fetchTeachers])

  function handleResetFilters() {
    setSearch('')
    setCategoryIds([])
    setLanguages([])
    setMaxPrice(0)
  }

  const loadMore = useCallback(async () => {
    if (isLoading || !canLoadMore) return
    const query: ITeachersQuery = {
      ...currentQuery.current,
      page: page + 1
    }
    await fetchTeachers(query, true)
  }, [isLoading, canLoadMore, page, fetchTeachers])

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadMore()
      },
      {rootMargin: '400px', threshold: 0}
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [loadMore])

  return (
    <div data-study-header={studyHeader ? '' : undefined} className={`container default_content ${styles.content}`}>
      <NavBar />

      <div className={styles.main_content}>
        {subject && (
          <Link className={styles.allTeachers} href="/teachers">
            <ArrowLeft size={17} aria-hidden />{t('allTeachers')}
          </Link>
        )}
        <div className={styles.title_box}>
          <h1>{subject?.title ?? t('title')}</h1>
          <div className={styles.decor_line} />
        </div>

        <section className={styles.filters} aria-label={t('filtersTitle')}>
          <div className={styles.filters_head}>
            <button type="button" className={styles.filters_title} aria-expanded={filtersOpen}
              aria-controls="catalog-filters" onClick={() => {
                if (!filtersOpen) sendSiteActivity('catalog_filters_open')
                setFiltersOpen(!filtersOpen)
              }}>
              <SlidersHorizontal size={17} />{t('filtersTitle')}{filterCount > 0 && ` (${filterCount})`}
              <ChevronDown size={18} />
            </button>
            {filterCount > 0 && (
            <button type='button' className={styles.reset_btn} onClick={handleResetFilters}>
              <span className={styles.reset_icon}>
                <svg className={styles.reset_icon_default} viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round'><path d='M3 12a9 9 0 1 0 3-6.7' /><path d='M3 4v5h5' /></svg>
                <svg className={styles.reset_icon_hover} viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2.2' strokeLinecap='round' strokeLinejoin='round'><path d='M4 12l5 5L20 6' /></svg>
              </span>
              {t('resetFilters')}
            </button>)}
          </div>

          <div id="catalog-filters" hidden={!filtersOpen} className={styles.filters_body}>
            <div className={styles.filters_row}>
              <label className={styles.field}>
                <span className={styles.field_label}>{t('nameFieldLabel')}</span>
                <span className={styles.field_control}>
                  <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.6' strokeLinecap='round' strokeLinejoin='round'><circle cx='11' cy='11' r='7' /><path d='M20 20l-3.2-3.2' /></svg>
                  <input
                    className={styles.field_input}
                    type='text'
                    placeholder={t('searchPlaceholder')}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </span>
              </label>

              <div className={styles.field}>
                <PriceStepperUI step={5} placeholder={t('noBudgetLimit')} label={t('maxPriceLabel')} value={maxPrice} onChange={setMaxPrice} />
              </div>
              <div className={styles.field}>
                <span className={styles.field_label}>{t('teachingLanguage')}</span>
                <SelectUI className={styles.lang} ariaLabel={t('teachingLanguage')}
                  value={languages[0] ?? ''} onChange={code => setLanguages(code ? [code] : [])}
                  options={[
                    {value: '', label: t('anyLanguage'), icon: <Globe2 size={17} />},
                    ...TEACHER_LANGUAGES.map(lang => ({
                      value: lang.code, label: lang.native, icon: <FlagIcon code={lang.flag} width={18} />
                    }))
                  ]} />
              </div>
            </div>

            {!subject && quickSubjects.length > 0 && (
              <div className={styles.subjects} role="group" aria-label={t('subjectFieldLabel')}>
                <button type="button" aria-pressed={!categoryIds.length} onClick={() => setCategoryIds([])}>
                  {t('allSubjects')}
                </button>
                {quickSubjects.map(({id, name}) => (
                  <button type="button" key={id} aria-pressed={categoryIds.includes(id)}
                    onClick={() => toggleSubject(id)}>
                    {name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <div className={styles.grid} data-design="classic">
          {teachers.map((teacher) => (
            <div key={teacher.id} className={styles.cardSlot}>
              <TeacherCard teacher={teacher} catalog={{
                onSubject: id => {
                  toggleSubject(id)
                  setFiltersOpen(true)
                  document.getElementById('catalog-filters')?.parentElement?.scrollIntoView({block: 'start'})
                },
                onBook: booking.start,
                busy: booking.busy
              }} />
            </div>
          ))}
          {isLoading && (
            <>
              <div className={styles.skeleton} />
              <div className={styles.skeleton} />
              <div className={styles.skeleton} />
            </>
          )}
        </div>

        {!isLoading && teachers.length === 0 && (
          <p className={styles.empty}>{t('empty')}</p>
        )}

        {canLoadMore && <div ref={sentinelRef} className={styles.sentinel} aria-hidden='true' />}
        {!canLoadMore && teachers.length > 0 && (
          <p className={styles.end_message}>{t('noMore')}</p>
        )}
      </div>

      {booking.modal}

      <div className='mobile_padding' />
    </div>
  )
}

export default TeachersPage
