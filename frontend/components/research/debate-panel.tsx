import type { DebatePoint, JudgeVerdict } from '@/lib/api-types'
import { asArray, asText, formatSignedPoints, isFiniteNumber } from '@/lib/format'

interface DebatePanelProps {
  bull: DebatePoint[]
  bear: DebatePoint[]
  risk: DebatePoint[]
  judge?: JudgeVerdict
}

export function DebatePanel({ bull, bear, risk, judge }: DebatePanelProps) {
  const adjustment = judge?.adjustment_pts
  const reason = asText(judge?.reason)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <DebateColumn title="Bull case" points={bull} />
        <DebateColumn title="Bear case" points={bear} />
        <DebateColumn title="Risks" points={risk} />
      </div>
      <div className="rounded-md border border-border p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="text-sm font-medium">Judge verdict</h4>
          <span className="font-mono text-sm tabular-nums">
            {isFiniteNumber(adjustment) ? formatSignedPoints(adjustment) : 'No adjustment returned'}
          </span>
        </div>
        {reason && <p className="mt-2 text-sm text-muted-foreground text-pretty">{reason}</p>}
      </div>
    </div>
  )
}

function DebateColumn({ title, points }: { title: string; points: DebatePoint[] }) {
  return (
    <div>
      <h4 className="mb-2 text-sm font-medium">{title}</h4>
      {points.length === 0 ? (
        <p className="text-sm text-muted-foreground">None returned.</p>
      ) : (
        <ul className="space-y-3">
          {points.map((item, index) => {
            const claimIds = asArray<unknown>(item.claim_ids).filter(isFiniteNumber)
            return (
              <li key={index} className="text-sm text-pretty">
                {asText(item.point) ?? '(no point text)'}
                {claimIds.length > 0 && (
                  <span className="mt-1 block font-mono text-xs text-muted-foreground">
                    Claims {claimIds.join(', ')}
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
