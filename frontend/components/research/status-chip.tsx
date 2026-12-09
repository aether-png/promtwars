import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type ChipTone = 'positive' | 'negative' | 'neutral'

const toneClasses: Record<ChipTone, string> = {
  positive: 'border-primary/50 bg-primary/10 text-primary',
  negative: 'border-destructive/50 bg-destructive/10 text-destructive',
  neutral: 'border-border bg-muted text-muted-foreground',
}

export function StatusChip({ tone, children }: { tone: ChipTone; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded border px-1.5 py-0.5 text-xs font-medium whitespace-nowrap',
        toneClasses[tone],
      )}
    >
      {children}
    </span>
  )
}
