'use client'

import Image from 'next/image'
import { useState } from 'react'

export function ProfileAvatar({ src, name, size, className, fallbackClassName }: {
  src?: string | null
  name: string
  size: number
  className: string
  fallbackClassName?: string
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  if (!src || src === failedSrc) {
    const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()
    return <span aria-hidden="true" className={fallbackClassName ?? className}>{initials || '?'}</span>
  }

  return (
    <Image
      src={src}
      width={size}
      height={size}
      alt=""
      className={className}
      unoptimized={/^https:\/\/(?:avatars\.yandex\.net|cdn\d*\.telesco\.pe)\//i.test(src)}
      onError={() => setFailedSrc(src)}
    />
  )
}
