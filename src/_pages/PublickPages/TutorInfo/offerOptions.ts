import {useLocale} from 'next-intl'
import {useCategories} from '@/shared/ui/inputs/CategorySelect/CategorySelect'
import {useState} from 'react'

export const durations = [30, 45, 60, 90, 120, 180]

export function useOfferSubject(initialId?: string, preselect = false) {
  const locale = useLocale()
  const {data = [], isError, isLoading, refetch} = useCategories(locale)
  const [id, setId] = useState(initialId)
  const roots = data.filter(category => category.levelNumber === 1)
  const subject = id ? roots.find(category => category.id === id)
    : preselect ? roots.find(category => category.slug === 'mathematics') ?? roots[0] : undefined
  return {subject, setId, unavailable: isError || (!isLoading && !roots.length), refetch}
}
