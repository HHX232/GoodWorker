import { useEffect, useRef, useState } from 'react'

export function useNearViewport<T extends Element>(rootMargin = '200px 0px', threshold = 0) {
  const ref = useRef<T>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    if (!('IntersectionObserver' in window)) {
      setNear(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || entry.intersectionRatio < threshold) return
      setNear(true)
      observer.disconnect()
    }, { rootMargin, threshold })
    observer.observe(element)
    return () => observer.disconnect()
  }, [rootMargin, threshold])
  return [ref, near] as const
}
