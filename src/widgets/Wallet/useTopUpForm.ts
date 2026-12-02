'use client'

import { useCallback, useEffect, useState } from 'react'
import { notifyWalletChanged } from './walletEvents'

export interface WalletBalance {
  balanceCents: number
  isVip: boolean
  vipExpiresAt: string | null
  postsHighlightedUntil: string | null
  pinnedInListUntil: string | null
}

export const MIN_DEPOSIT_DOLLARS = 1
export const MAX_DEPOSIT_DOLLARS = 1000
export const VIP_BONUS_THRESHOLD_DOLLARS = 5

export function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`
}

type Translate = (key: string, values?: Record<string, string | number>) => string

// Shared top-up logic behind /wallet and the inline balance card on /vip — same
// endpoints, same validation, same success/error copy (namespace 'wallet' in
// messages/*.json). Each page renders its own markup/styles on top of this.
export function useWalletBalance() {
  const [balance, setBalance] = useState<WalletBalance | null>(null)
  const [balanceLoading, setBalanceLoading] = useState(true)

  const fetchBalance = useCallback(async () => {
    try {
      const res = await fetch('/api/wallet/balance')
      if (!res.ok) return
      setBalance(await res.json())
    } catch {
      // ignore — panel just keeps its last known value
    } finally {
      setBalanceLoading(false)
    }
  }, [])

  useEffect(() => { fetchBalance() }, [fetchBalance])

  return { balance, balanceLoading, fetchBalance }
}
