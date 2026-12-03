'use client'

import { ImagePlus, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { uploadFile } from '@/shared/lib/uploadFile'
import styles from './CreateServiceModal.module.scss'

const aspect = 16 / 9
const photoTypes = ['image/jpeg', 'image/png', 'image/webp']
const maxBytes = 10 * 1024 * 1024
const center = { x: 0.5, y: 0.5 }
const clamp = (value: number) => Math.min(1, Math.max(0, value))

export function ServicePhotoPicker({ value, sourceUrl, onChange, disabled, onBusy }: {
  value: string | null
  sourceUrl?: string | null
  onChange: (value: string | null) => void
  disabled?: boolean
  onBusy: (busy: boolean) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const chooseRef = useRef<HTMLButtonElement>(null)
  type PhotoSource = File | string
  const [cropSource, setCropSource] = useState<PhotoSource | null>(null)
  const [original, setOriginal] = useState<PhotoSource | null>(null)
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)
  const recropSource = original ?? sourceUrl

  function closeCrop() {
    setCropSource(null)
    chooseRef.current?.focus()
  }

  async function saveCrop(file: File) {
    setUploading(true)
    onBusy(true)
    try {
      onChange(await uploadFile(file, 'service-photos'))
      setOriginal(cropSource)
      closeCrop()
    } finally {
      setUploading(false)
      onBusy(false)
    }
  }

  return (
    <div className={styles.field}>
      {value && <img className={styles.servicePhotoPreview} src={value} alt="Текущее фото предложения" />}
      <div className={styles.servicePhotoActions}>
        <button ref={chooseRef} type="button" className={styles.cancelBtn} disabled={disabled || uploading}
          onClick={() => inputRef.current?.click()}>
          <ImagePlus size={16} aria-hidden /> {value ? 'Заменить фото' : 'Выбрать фото'}
        </button>
        <input ref={inputRef} type="file" accept={photoTypes.join(',')} hidden onChange={event => {
          const selected = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (!selected) return
          if (!photoTypes.includes(selected.type) || selected.size > maxBytes) {
            setError('Выберите JPG, PNG или WebP размером до 10 МБ.')
            return
          }
          setError('')
          setCropSource(selected)
        }} />
        {value && recropSource && (
          <button type="button" className={styles.cancelBtn} disabled={disabled || uploading}
            onClick={() => setCropSource(recropSource)}>Обрезать фото</button>
        )}
        {(value || sourceUrl) && (
          <button type="button" className={styles.cancelBtn} disabled={disabled || uploading}
            onClick={() => { setOriginal(null); onChange(null) }}>Убрать фото</button>
        )}
      </div>
      {error && <span className={styles.error} role="alert">{error}</span>}
      {cropSource && <PhotoCropDialog file={typeof cropSource === 'string' ? null : cropSource}
        sourceUrl={typeof cropSource === 'string' ? cropSource : null}
        busy={uploading} onClose={closeCrop} onSave={saveCrop} />}
    </div>
  )
}

function PhotoCropDialog({ file, sourceUrl, busy, onClose, onSave }: {
  file: File | null
  sourceUrl?: string | null
  busy: boolean
  onClose: () => void
  onSave: (file: File) => Promise<void>
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const imageRef = useRef<HTMLImageElement>(null)
  const applying = useRef(false)
  const drag = useRef<{
    startX: number; startY: number; left: number; top: number; scale: number; width: number; resize: boolean
  } | null>(null)
  const [objectUrl, setObjectUrl] = useState('')
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [zoom, setZoom] = useState(1.25)
  const [position, setPosition] = useState(center)
  const [error, setError] = useState('')
  const src = file ? objectUrl : sourceUrl
  const ready = size.width > 0 && size.height > 0
  const baseWidth = Math.min(size.width, size.height * aspect)
  const cropWidth = baseWidth / zoom
  const cropHeight = cropWidth / aspect
  const overflowX = Math.max(0, size.width - cropWidth)
  const overflowY = Math.max(0, size.height - cropHeight)
  const left = overflowX * position.x
  const top = overflowY * position.y

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setObjectUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  async function applyCrop() {
    if (!imageRef.current || !ready || busy || applying.current) return
    applying.current = true
    setError('')
    try {
      const canvas = document.createElement('canvas')
      canvas.width = Math.min(1280, Math.max(1, Math.round(cropWidth)))
      canvas.height = Math.max(1, Math.round(canvas.width / aspect))
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Canvas unavailable')
      context.drawImage(imageRef.current, left, top,
        cropWidth, cropHeight, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.9))
      if (!blob) throw new Error('Crop failed')
      const extension = blob.type === 'image/webp' ? 'webp' : 'png'
      await onSave(new File([blob], `service-photo.${extension}`, { type: blob.type }))
    } catch {
      setError('Не удалось сохранить обрезку. Попробуйте ещё раз.')
    } finally {
      applying.current = false
    }
  }

  return (
    <dialog ref={dialogRef} className={`${styles.modal} ${styles.kufarDialog}`} aria-labelledby="service-crop-heading"
      onClick={event => event.stopPropagation()}
      onCancel={event => {
        event.preventDefault()
        event.stopPropagation()
        if (!busy) onClose()
      }}>
      <div className={styles.header}>
        <h2 className={styles.heading} id="service-crop-heading">Обрезать фото</h2>
        <button type="button" className={styles.closeBtn} disabled={busy} onClick={onClose} aria-label="Закрыть">
          <X size={16} aria-hidden />
        </button>
      </div>
      <div className={styles.form}>
        <div className={styles.serviceCropViewport} style={ready ? {
          width: `min(100%, ${42 * size.width / size.height}vh, ${360 * size.width / size.height}px)`,
        } : undefined}>
          {src && <img ref={imageRef} src={src} alt="Исходное фото" draggable={false}
            onLoad={event => {
              const { naturalWidth, naturalHeight } = event.currentTarget
              setSize({ width: naturalWidth, height: naturalHeight })
            }}
            onError={() => setError('Не удалось открыть фото. Выберите другой файл.')} />}
          {ready && <div className={styles.serviceCropFrame}
            style={{
              left: `${100 * left / size.width}%`, top: `${100 * top / size.height}%`,
              width: `${100 * cropWidth / size.width}%`, height: `${100 * cropHeight / size.height}%`,
            }}
            onPointerDown={event => {
              if (busy || event.button !== 0 || !event.isPrimary) return
              const scale = size.width / event.currentTarget.parentElement!.getBoundingClientRect().width
              drag.current = {
                startX: event.clientX, startY: event.clientY, left, top, scale, width: cropWidth,
                resize: event.target !== event.currentTarget,
              }
              event.currentTarget.setPointerCapture(event.pointerId)
            }}
            onPointerMove={event => {
              const start = drag.current
              if (!start || !event.isPrimary) return
              const dx = (event.clientX - start.startX) * start.scale
              const dy = (event.clientY - start.startY) * start.scale
              if (start.resize) {
                const maxWidth = Math.min(size.width - start.left, (size.height - start.top) * aspect)
                const delta = (dx + dy / aspect) / (1 + 1 / aspect ** 2)
                const width = Math.min(maxWidth, Math.max(baseWidth / 3, start.width + delta))
                setZoom(baseWidth / width)
                const availableX = size.width - width
                const availableY = size.height - width / aspect
                setPosition({
                  x: availableX > 0 ? clamp(start.left / availableX) : 0,
                  y: availableY > 0 ? clamp(start.top / availableY) : 0,
                })
              } else {
                setPosition({
                  x: overflowX > 0 ? clamp((start.left + dx) / overflowX) : 0,
                  y: overflowY > 0 ? clamp((start.top + dy) / overflowY) : 0,
                })
              }
            }}
            onLostPointerCapture={() => { drag.current = null }}>
            <span className={styles.serviceCropHandle} aria-hidden />
          </div>}
        </div>
        <label className={styles.field}>Масштаб обрезки
          <input type="range" min={1} max={3} step={0.01} value={zoom} disabled={!ready || busy}
            onChange={event => setZoom(Number(event.target.value))} />
        </label>
        {overflowX > 0.01 && <label className={styles.field}>Положение по горизонтали
          <input type="range" min={0} max={1} step={0.01} value={position.x} disabled={busy}
            onChange={event => setPosition({ ...position, x: Number(event.target.value) })} />
        </label>}
        {overflowY > 0.01 && <label className={styles.field}>Положение по вертикали
          <input type="range" min={0} max={1} step={0.01} value={position.y} disabled={busy}
            onChange={event => setPosition({ ...position, y: Number(event.target.value) })} />
        </label>}
        {error && <span className={styles.error} role="alert">{error}</span>}
      </div>
      <div className={styles.footer}>
        <button type="button" className={styles.cancelBtn} disabled={busy} onClick={onClose}>Отмена</button>
        <button type="button" className={styles.submitBtn} disabled={!ready || busy} onClick={applyCrop}>
          {busy ? 'Сохраняем…' : 'Применить обрезку'}
        </button>
      </div>
    </dialog>
  )
}
