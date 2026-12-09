'use client'

import { useEffect, useRef, useState } from 'react'
import { formatFraction } from '@/lib/format'

interface AnimatedPercentProps {
  value: number
  from?: number
  durationMs?: number
  className?: string
}

// Tweens a 0–1 probability to its new value. Honors reduced motion by jumping straight to the value.
export function AnimatedPercent({ value, from, durationMs = 400, className }: AnimatedPercentProps) {
  const [display, setDisplay] = useState(from ?? value)
  const displayRef = useRef(from ?? value)

  useEffect(() => {
    const start = displayRef.current
    if (start === value) return

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      displayRef.current = value
      setDisplay(value)
      return
    }

    const startedAt = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / durationMs)
      const eased = 1 - (1 - progress) ** 3
      const next = start + (value - start) * eased
      displayRef.current = next
      setDisplay(next)
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, durationMs])

  return <span className={className}>{formatFraction(display)}</span>
}
