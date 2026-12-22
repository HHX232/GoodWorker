'use client'

import { useSession } from 'next-auth/react'
import useSWR from 'swr'

export function useOfferStatus(enabled = true) {
  const { data } = useSession()
  const user = data?.user
  const teacherId = enabled && (user?.role === 'TEACHER' || user?.role === 'ADMIN') ? user.id : null
  const { data: needsOffer, mutate } = useSWR(
    teacherId ? ['/api/services/first-service-reminder', teacherId] : null,
    async ([url]) => {
      const response = await fetch(url, { cache: 'no-store' })
      if (!response.ok) throw new Error('Offer status unavailable')
      return (await response.json()).show === true
    },
    { shouldRetryOnError: false },
  )
  return { needsOffer: !!teacherId && needsOffer === true, refreshOffers: mutate }
}
