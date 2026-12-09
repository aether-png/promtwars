'use client'

import { useEffect, useState } from 'react'

const SLOW_REQUEST_DELAY_MS = 4000

// Reports true once a request has been loading longer than the free-tier wake-up threshold.
export function useSlowRequest(isLoading: boolean): boolean {
  const [isSlow, setIsSlow] = useState(false)

  useEffect(() => {
    if (!isLoading) return
    const timer = setTimeout(() => setIsSlow(true), SLOW_REQUEST_DELAY_MS)
    return () => {
      clearTimeout(timer)
      setIsSlow(false)
    }
  }, [isLoading])

  return isLoading && isSlow
}
