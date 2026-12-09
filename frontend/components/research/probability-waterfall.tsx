import type { WaterfallStep } from '@/lib/api-types'
import { asStringList, asText, formatFraction, formatSignedPoints, isFiniteNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

function deltaToneClass(delta: number | null): string {
  if (delta === null || delta === 0) return 'text-muted-foreground'
  return delta > 0 ? 'text-primary' : 'text-destructive'
}

export function ProbabilityWaterfall({ steps }: { steps: WaterfallStep[] }) {
  if (steps.length === 0) {
    return <p className="text-sm text-muted-foreground">No step breakdown was returned for this analysis.</p>
  }

  return (
    <ol aria-label="Probability steps" className="space-y-3">
      {steps.map((step, index) => {
        const delta = isFiniteNumber(step.delta_pts) ? step.delta_pts : null
        const probAfter = isFiniteNumber(step.prob_after) ? step.prob_after : null
        const barWidth = probAfter === null ? 0 : Math.min(100, Math.max(0, probAfter * 100))
        const moved = delta !== null && delta !== 0
        const docIds = asStringList(step.doc_ids)
        const label = asText(step.label) ?? `Step ${index + 1}`

        return (
          <li
            key={`${label}-${index}`}
            className={cn('rounded-md border border-border p-3', moved && 'border-primary/50 bg-primary/5')}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className="text-sm font-medium">{label}</p>
              <p className="flex items-baseline gap-3 font-mono text-sm tabular-nums">
                <span className={deltaToneClass(delta)}>{formatSignedPoints(delta)}</span>
                <span>{formatFraction(probAfter)}</span>
              </p>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <div
                className="h-full rounded-full bg-primary/70 transition-[width] duration-500 motion-reduce:transition-none"
                style={{ width: `${barWidth}%` }}
              />
            </div>
            {asText(step.reason) && <p className="mt-2 text-sm text-muted-foreground text-pretty">{step.reason}</p>}
            {docIds.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {docIds.map((docId) => (
                  <li
                    key={docId}
                    className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs break-all text-muted-foreground"
                  >
                    {docId}
                  </li>
                ))}
              </ul>
            )}
          </li>
        )
      })}
    </ol>
  )
}
