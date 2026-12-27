'use client'
import {axiosClassic} from '@/shared/api'
import {useLocale} from 'next-intl'
import {useQuery} from '@tanstack/react-query'
import {useEffect, useRef, useState, type ReactNode} from 'react'
import {createPortal} from 'react-dom'
import styles from './CategorySelect.module.scss'

export interface CategoryOption {
  id: string
  slug: string
  levelNumber: number
  name: string
  parentId: string | null
}

/** Full ancestor-to-leaf label, e.g. "Русский - Фонетика - ...". */
export function getCategoryPath(id: string, categories: CategoryOption[]): string {
  const byId = new Map(categories.map((c) => [c.id, c]))
  const parts: string[] = []
  let cur = byId.get(id)
  while (cur) {
    parts.unshift(cur.name)
    cur = cur.parentId ? byId.get(cur.parentId) : undefined
  }
  return parts.join(' - ')
}

/** Top-level ancestor id of a category (or itself, if already top-level). */
function getRootId(id: string, categories: CategoryOption[]): string {
  const byId = new Map(categories.map((c) => [c.id, c]))
  let cur = byId.get(id)
  while (cur?.parentId) {
    const parent = byId.get(cur.parentId)
    if (!parent) break
    cur = parent
  }
  return cur?.id ?? id
}

interface CategorySelectProps {
  langCode?: string
  muted?: boolean
  canSelectMany?: boolean
  maxLevel?: number
  /** Restrict the tree to these top-level category ids and their descendants (e.g. a teacher's own registered subjects). */
  allowedRootIds?: string[]
  value: string[]
  onChange: (ids: string[]) => void
  placeholder?: string
  error?: boolean
  /** Extra class on the trigger button, e.g. to match a host form's own input styling. */
  triggerClassName?: string
  dropdownClassName?: string
  /** Plain label and automatic close for a single subject. */
  compact?: boolean
  /** Small caption shown below the category list, e.g. pointing to where to add a missing subject. */
  footerHint?: ReactNode
}

const ACCENT_COLORS = ['#EC972A', '#FF7A00', '#BD00FF']

function getAccentColor(index: number) {
  return ACCENT_COLORS[index % ACCENT_COLORS.length]
}

function buildTree(categories: CategoryOption[]) {
  const map: Record<string, CategoryOption[]> = {}

  categories.forEach((cat) => {
    const key = cat.parentId ?? 'root'
    if (!map[key]) map[key] = []
    map[key].push(cat)
  })

  return map
}

export function useCategories(langCode: string) {
  return useQuery({
    queryKey: ['categories', langCode],
    queryFn: async () => {
      const {data} = await axiosClassic.get<CategoryOption[]>('/categories', {
        params: {langCode}
      })
      return data
    },
    staleTime: 1000 * 60 * 5
  })
}

export function CategorySelect({
  langCode,
  muted = false,
  canSelectMany = true,
  maxLevel,
  allowedRootIds,
  value,
  onChange,
  placeholder,
  error,
  triggerClassName,
  dropdownClassName,
  compact = false,
  footerHint
}: CategorySelectProps) {
  const single = compact && !canSelectMany
  const locale = useLocale()
  const activeLang = langCode ?? locale
  const activePlaceholder = placeholder ?? (locale === 'ru' ? 'Выберите категории' : locale === 'hi' ? 'श्रेणियाँ चुनें' : locale === 'zh' ? '选择类别' : 'Select categories')
  const [open, setOpen] = useState(false)
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())
  const rootRef = useRef<HTMLDivElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const [coords, setCoords] = useState<{top: number; left: number; width: number; maxHeight: number; above: boolean; portal: HTMLElement} | null>(null)

  useEffect(() => {
    if (!open) return
    const id = requestAnimationFrame(() => {
      rootRef.current?.scrollIntoView({block: 'nearest', behavior: 'smooth'})
    })
    return () => cancelAnimationFrame(id)
  }, [open])

  // Dropdown is portaled out of the tree (a modal ancestor's transform/overflow
  // would otherwise clip it), so its position has to be tracked manually. Height
  // is clamped to whatever room is actually left below the trigger — a trigger
  // sitting low in a tall modal would otherwise let the list run off the bottom
  // of the viewport with no way to reach the rest of it.
  useEffect(() => {
    if (!open) return
    const EDGE_MARGIN = 12
    const MIN_HEIGHT = 120
    const PREFERRED_MAX = 360

    const updateCoords = () => {
      if (!rootRef.current) return
      const rect = rootRef.current.getBoundingClientRect()
      const spaceBelow = window.innerHeight - rect.bottom - EDGE_MARGIN
      const above = single && spaceBelow < 180 && rect.top > spaceBelow
      const available = above ? rect.top - EDGE_MARGIN : spaceBelow
      const maxHeight = Math.max(MIN_HEIGHT, Math.min(PREFERRED_MAX, available))
      const portal = rootRef.current.closest('dialog') ?? document.getElementById('modal_portal') ?? document.body
      setCoords({top: above ? rect.top : rect.bottom, left: rect.left, width: rect.width, maxHeight, above, portal})
    }
    updateCoords()
    window.addEventListener('resize', updateCoords)
    window.addEventListener('scroll', updateCoords, true)
    return () => {
      window.removeEventListener('resize', updateCoords)
      window.removeEventListener('scroll', updateCoords, true)
    }
  }, [open, single])

  const {data: allCategories = [], isLoading} = useCategories(activeLang)
  const levelFiltered = maxLevel ? allCategories.filter((c) => c.levelNumber <= maxLevel) : allCategories
  // `allowedRootIds` may itself hold non-root ids (a teacher can be linked to
  // a level-2/3 category directly) — normalize to actual roots before
  // comparing, otherwise a teacher linked only to sub-categories sees nothing.
  // An empty/missing list means "not scoped yet", not "nothing allowed".
  const allowedRoots = allowedRootIds?.length
    ? new Set(allowedRootIds.map((id) => getRootId(id, allCategories)))
    : null
  const categories = allowedRoots
    ? levelFiltered.filter((c) => allowedRoots.has(getRootId(c.id, allCategories)))
    : levelFiltered

  const treeMap = buildTree(categories)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node
      const insideRoot = rootRef.current?.contains(target)
      const insideDropdown = dropdownRef.current?.contains(target)
      if (!insideRoot && !insideDropdown) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const toggle = (id: string) => {
    if (single) {
      onChange([id])
      setOpen(false)
      rootRef.current?.querySelector('button')?.focus({preventScroll: true})
    } else if (canSelectMany) {
      onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])
    } else {
      onChange(value.includes(id) ? [] : [id])
    }
  }

  const toggleExpand = (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const selectedCategories = categories.filter((c) => value.includes(c.id))

  function getColorForId(id: string): string {
    const cat = categories.find((c) => c.id === id)
    if (!cat) return ACCENT_COLORS[0]

    const rootParent = cat.parentId ?? cat.id
    const rootList = treeMap['root'] || []
    const idx = rootList.findIndex((c) => c.id === rootParent)

    return getAccentColor(idx >= 0 ? idx : 0)
  }

  function renderNodes(parentId: string | null, level: number): React.ReactNode {
    if (maxLevel && level > maxLevel) return null

    const nodes = treeMap[parentId ?? 'root'] || []

    if (level === 3) {
      // level 3 — чипсы
      return (
        <>
          {nodes.map((cat) => {
            const isActive = value.includes(cat.id)
            return (
              <button
                key={cat.id}
                type='button'
                className={`${styles.child_chip} ${isActive ? styles.child_chip_active : ''}`}
                data-muted={muted || undefined}
                aria-pressed={isActive}
                style={isActive && !muted ? {background: '#EC972A', borderColor: '#EC972A'} : {}}
                onClick={() => toggle(cat.id)}
              >
                {cat.name}
              </button>
            )
          })}
        </>
      )
    }

    return nodes.map((cat, index) => {
      const isActive = value.includes(cat.id)
      const isExpanded = expandedIds.has(cat.id)
      const hasChildren = !!treeMap[cat.id]?.length
      const color = getAccentColor(index)

      return (
        <div key={cat.id} className={styles.group}>
          <div className={styles.row}>
            <button
              type='button'
              className={`${styles.row_label} ${isActive ? styles.row_label_active : ''}`}
              aria-pressed={isActive}
              data-muted={muted || undefined}
              style={isActive && !single && !muted ? {color, borderColor: color} : {}}
              onClick={() => toggle(cat.id)}
            >
              {cat.name}
            </button>

            {hasChildren && (
              <button
                type='button'
                className={`${styles.expand_btn} ${isExpanded ? styles.expand_btn_open : ''}`}
                onClick={(e) => toggleExpand(cat.id, e)}
              >
                <svg width='12' height='12' viewBox='0 0 12 12' fill='none'>
                  <path
                    d='M2 4L6 8L10 4'
                    stroke='currentColor'
                    strokeWidth='1.5'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                  />
                </svg>
              </button>
            )}
          </div>

          {hasChildren && isExpanded && <div className={styles.children}>{renderNodes(cat.id, level + 1)}</div>}
        </div>
      )
    })
  }

  return (
    <div className={styles.root} ref={rootRef} onKeyDown={event => {
      if (!single || !open) return
      if (event.key === 'Escape' || event.key === 'Tab') {
        if (event.key === 'Escape') event.preventDefault()
        setOpen(false)
        rootRef.current?.querySelector('button')?.focus({preventScroll: true})
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        const items = Array.from(dropdownRef.current?.querySelectorAll('button') ?? [])
        const index = items.findIndex(item => item === document.activeElement)
        const next = event.key === 'ArrowDown' ? index + 1 : index <= 0 ? items.length - 1 : index - 1
        items[next % items.length]?.focus()
      }
    }}>
      {open && <div className={styles.scrim} onClick={() => setOpen(false)} aria-hidden='true' />}
      <button
        type='button'
        className={`${styles.trigger} ${open ? styles.trigger_open : ''} ${error ? styles.trigger_error : ''} ${triggerClassName ?? ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        disabled={isLoading}
      >
        {selectedCategories.length === 0 ? (
          <span className={styles.placeholder}>{isLoading ? '...' : activePlaceholder}</span>
        ) : single ? <span>{selectedCategories[0].name}</span> : (
          <div className={styles.tags}>
            {selectedCategories.map((cat) => (
              <span
                key={cat.id}
                className={styles.tag}
                data-muted={muted || undefined}
                style={muted ? undefined : {
                  background: getColorForId(cat.id),
                  color: '#fff'
                }}
              >
                {getCategoryPath(cat.id, categories)}
                <span
                  className={styles.tag_remove}
                  onMouseDown={(e) => {
                    e.stopPropagation()
                    toggle(cat.id)
                  }}
                >
                  ×
                </span>
              </span>
            ))}
          </div>
        )}

        <span className={`${styles.arrow} ${open ? styles.arrow_up : ''}`}>
          <svg width='12' height='12' viewBox='0 0 12 12' fill='none'>
            <path
              d='M2 4L6 8L10 4'
              stroke='currentColor'
              strokeWidth='1.5'
              strokeLinecap='round'
              strokeLinejoin='round'
            />
          </svg>
        </span>
      </button>

      {open && coords && typeof document !== 'undefined' && createPortal(
        <div
          ref={dropdownRef}
          className={`${styles.dropdown} ${dropdownClassName ?? ''}`}
          style={{position: 'fixed', top: coords.top, transform: coords.above ? 'translateY(-100%)' : undefined, left: coords.left, width: coords.width, maxHeight: coords.maxHeight, zIndex: 2147483000}}
        >
          {(treeMap['root']?.length ?? 0) === 0 && !isLoading && <div className={styles.empty}>{activeLang === 'ru' ? 'Нет категорий' : activeLang === 'hi' ? 'कोई श्रेणी नहीं' : activeLang === 'zh' ? '暂无类别' : 'No categories'}</div>}

          {renderNodes(null, 1)}

          {footerHint && <div className={styles.footerHint}>{footerHint}</div>}
        </div>,
        coords.portal
      )}
    </div>
  )
}
