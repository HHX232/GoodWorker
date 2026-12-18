'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Camera } from 'lucide-react'
import { toast } from 'sonner'
import 'mathlive/static.css'
import { useThemeCtx } from '@/app/providers/ThemeContext'
import { InsufficientBalanceModal } from '@/widgets/Wallet/InsufficientBalanceModal/InsufficientBalanceModal'
import { formatCents } from '@/widgets/Wallet/useTopUpForm'
import { FormulaPhotoModal } from './FormulaPhotoModal'
import { INK_PALETTE } from './shapeGeometry'
import styles from './FormulaKeyboard.module.scss'

function SparklesIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2.5c.4 3.2 1 5.6 1.9 7.1 1 1.6 2.7 2.7 5.1 3.4-2.4.7-4.1 1.8-5.1 3.4-.9 1.5-1.5 3.9-1.9 7.1-.4-3.2-1-5.6-1.9-7.1-1-1.6-2.7-2.7-5.1-3.4 2.4-.7 4.1-1.8 5.1-3.4.9-1.5 1.5-3.9 1.9-7.1z"
        fill="currentColor"
      />
      <path
        d="M19 3c.2 1.3.5 2.3.9 2.9.4.6 1.1 1.1 2.1 1.4-1 .3-1.7.8-2.1 1.4-.4.6-.7 1.6-.9 2.9-.2-1.3-.5-2.3-.9-2.9-.4-.6-1.1-1.1-2.1-1.4 1-.3 1.7-.8 2.1-1.4.4-.6.7-1.6.9-2.9z"
        fill="currentColor"
      />
    </svg>
  )
}

interface Props {
  initialLatex?: string
  initialColor?: string
  onInsert: (latex: string, dataUrl: string, width: number, height: number, color: string) => void
  onClose: () => void
  roomName?: string
  isVip?: boolean
  isAdmin?: boolean
  autoOpenAi?: boolean
}

export function FormulaKeyboard({ initialLatex, initialColor, onInsert, onClose, roomName, autoOpenAi }: Props) {
  const t = useTranslations('whiteboard.formulaKeyboard')
  const { isDark } = useThemeCtx()
  const containerRef = useRef<HTMLDivElement>(null)
  const fieldRef = useRef<{ value: string; focus: () => void } | null>(null)
  const [ready, setReady] = useState(false)
  const [isEmpty, setIsEmpty] = useState(!initialLatex?.trim())
  const [inserting, setInserting] = useState(false)
  const promptRef = useRef<HTMLTextAreaElement>(null)
  const [aiPrompt, setAiPrompt] = useState('')
  const [generating, setGenerating] = useState(false)
  const [color, setColor] = useState(initialColor ?? (isDark ? '#ececec' : '#1e1e1e'))
  const [photoModalOpen, setPhotoModalOpen] = useState(false)
  const [insufficientBalance, setInsufficientBalance] = useState<{ neededCents: number; availableCents: number } | null>(null)
  // Billing decides access now (payer is the room owner, not necessarily this caller — see
  // R17/402 handling below), not client-side VIP status — isVip/isAdmin are no longer used
  // to gate opening the AI panel/photo modal, only INSUFFICIENT_BALANCE from the API does.

  useEffect(() => {
    if (autoOpenAi || !initialLatex) promptRef.current?.focus()
  }, [autoOpenAi, initialLatex])

  useEffect(() => {
    let field: HTMLElement & { value: string; focus: () => void }
    let cancelled = false

    import('mathlive').then(() => {
      if (cancelled || !containerRef.current) return
      field = document.createElement('math-field') as typeof field
      field.value = initialLatex ?? ''
      field.setAttribute('style', 'width: 100%; font-size: 28px; border: none;')
      field.addEventListener('input', () => setIsEmpty(!field.value.trim()))
      // Excalidraw's global tool shortcuts (digits, letters) live on a
      // document-level keydown listener that doesn't recognize this custom
      // element as "text editing" — stop the event here so typing a formula
      // (e.g. the "2" in "x^2") doesn't switch the active drawing tool.
      field.addEventListener('keydown', (e) => e.stopPropagation())
      containerRef.current.appendChild(field)
      fieldRef.current = field
      if (initialLatex && !autoOpenAi && document.activeElement !== promptRef.current) {
        field.focus()
        window.mathVirtualKeyboard?.show()
      }
      setReady(true)
    })

    return () => {
      cancelled = true
      window.mathVirtualKeyboard?.hide()
      field?.remove()
    }
  }, [initialLatex, autoOpenAi])

  const handleInsert = useCallback(async () => {
    const latex = fieldRef.current?.value?.trim()
    if (!latex || inserting) return
    setInserting(true)
    try {
      const [{ convertLatexToMarkup }, html2canvasModule] = await Promise.all([
        import('mathlive'),
        import('html2canvas'),
      ])
      const html2canvas = html2canvasModule.default
      const markup = convertLatexToMarkup(latex, { defaultMode: 'math' })

      const holder = document.createElement('div')
      holder.style.position = 'fixed'
      holder.style.left = '-9999px'
      holder.style.top = '0'
      holder.style.padding = '12px'
      holder.style.fontSize = '32px'
      holder.style.color = color
      holder.innerHTML = markup
      document.body.appendChild(holder)

      await document.fonts.ready
      // transparent background — a formula's ink color should read correctly
      // whichever color the board itself is (light or dark theme)
      const canvas = await html2canvas(holder, { backgroundColor: null, scale: 2 })
      holder.remove()

      onInsert(latex, canvas.toDataURL('image/png'), canvas.width / 2, canvas.height / 2, color)
    } catch (err) {
      console.error('[FormulaKeyboard] insert failed:', err)
    } finally {
      setInserting(false)
    }
  }, [inserting, onInsert, color])

  const handleGenerate = useCallback(async () => {
    const description = aiPrompt.trim()
    if (!description || generating || !fieldRef.current) return
    setGenerating(true)
    try {
      const res = await fetch('/api/whiteboard/formula-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomName, description }),
      })
      const data = await res.json()
      if (!res.ok) {
        if (res.status === 402 && data.error === 'INSUFFICIENT_BALANCE') {
          setInsufficientBalance({ neededCents: data.neededCents, availableCents: data.availableCents })
          return
        }
        throw new Error(data.error ?? 'Failed')
      }
      if (data.chargedCents > 0) {
        toast.success(t('chargedToast', { amount: formatCents(data.chargedCents) }))
      }
      if (fieldRef.current) {
        fieldRef.current.value = data.latex
        setIsEmpty(!data.latex?.trim())
      }
      setAiPrompt('')
    } catch (err) {
      console.error('[FormulaKeyboard] AI generate failed:', err)
      toast.error(t('generateFailed'))
    } finally {
      setGenerating(false)
    }
  }, [aiPrompt, generating, roomName, t])

  const handlePhotoToggle = useCallback(() => {
    setPhotoModalOpen(true)
  }, [])

  const handlePhotoRecognized = useCallback((latex: string) => {
    if (fieldRef.current) {
      fieldRef.current.value = latex
      setIsEmpty(!latex.trim())
    }
    setPhotoModalOpen(false)
  }, [])

  return (
    <div className={styles.panel}>
      <div className={styles.aiPanel}>
        <label className={styles.aiLabel}>
          <span><SparklesIcon /> {t('createWithAi')}</span>
          <textarea
            ref={promptRef}
            className={styles.aiInput}
            rows={2}
            value={aiPrompt}
            disabled={generating}
            onChange={e => setAiPrompt(e.target.value)}
            onKeyDown={e => {
              e.stopPropagation()
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                handleGenerate()
              }
            }}
            placeholder={t('descriptionPlaceholder')}
            maxLength={200}
          />
        </label>
        <div className={styles.aiRow}>
          <button type="button" className={styles.aiGenerate} onClick={handleGenerate} disabled={!ready || !aiPrompt.trim() || generating}>
            {generating ? '…' : t('generate')}
          </button>
          <button type="button" className={styles.aiToggle} onClick={handlePhotoToggle} disabled={!ready || generating}>
            <Camera size={14} /> {t('photoToFormula')}
          </button>
        </div>
      </div>
      <span className={styles.manual}>{t('manualFormula')}</span>
      <div className={styles.field} ref={containerRef} />
      {photoModalOpen && (
        <FormulaPhotoModal
          roomName={roomName}
          onRecognized={handlePhotoRecognized}
          onClose={() => setPhotoModalOpen(false)}
        />
      )}
      {insufficientBalance && (
        <InsufficientBalanceModal
          neededCents={insufficientBalance.neededCents}
          availableCents={insufficientBalance.availableCents}
          onClose={() => setInsufficientBalance(null)}
        />
      )}
      {!ready && <div className={styles.loading}>{t('loadingKeyboard')}</div>}
      <div className={styles.colorRow}>
        {INK_PALETTE.map(swatch => (
          <button
            key={swatch}
            type="button"
            className={`${styles.swatch} ${color === swatch ? styles.swatchActive : ''}`}
            style={{ '--swatch-color': swatch } as React.CSSProperties}
            onClick={() => setColor(swatch)}
            title={swatch}
          />
        ))}
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.cancel} onClick={onClose}>
          {t('cancel')}
        </button>
        <button
          type="button"
          className={styles.insert}
          onClick={handleInsert}
          disabled={isEmpty || inserting}
        >
          {inserting ? t('inserting') : t('insert')}
        </button>
      </div>
    </div>
  )
}
