'use client'

import {useState} from 'react'

const colors = [
  ['#fde6d7', '#88360d'],
  ['#deecff', '#224975'],
  ['#d2f3e8', '#145544'],
  ['#eee9ff', '#483399']
]

export function StudentAvatar({name, avatarUrl, size = 42}: {name: string; avatarUrl?: string | null; size?: number}) {
  const [unavailable, setUnavailable] = useState<string>()
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => [...word][0])
    .join('')
    .toUpperCase()
  const [background, color] = colors[(name.charCodeAt(0) || 0) % colors.length]
  return (
    <span
      aria-hidden='true'
      style={{
        display: 'inline-grid',
        placeItems: 'center',
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: '50%',
        overflow: 'hidden',
        background,
        color,
        fontSize: Math.round(size * 0.35),
        fontWeight: 700,
        lineHeight: 1
      }}
    >
      {avatarUrl && unavailable !== avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={avatarUrl}
          loading='lazy'
          referrerPolicy='no-referrer'
          alt=''
          width={size}
          height={size}
          style={{objectFit: 'cover', width: '100%', height: '100%'}}
          onError={() => setUnavailable(avatarUrl)}
        />
      ) : (
        initials
      )}
    </span>
  )
}
