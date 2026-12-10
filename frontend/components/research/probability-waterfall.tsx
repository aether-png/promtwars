import type { WaterfallStep } from '@/lib/api-types'
import { asStringList, asText, formatFraction, formatSignedPoints, isFiniteNumber } from '@/lib/format'

interface Props {
  steps: WaterfallStep[]
  base?: number
  final?: number
  judgeReason?: string
}

export function ProbabilityWaterfall({ steps, base, final, judgeReason }: Props) {
  const includesBase = /^base rate$/i.test(asText(steps[0]?.label) ?? '')
  const rows = includesBase ? steps : [{ label: 'Base rate', prob_after: base }, ...steps]
  const levels = rows.map((row, i) => row.prob_after ?? (i === 0 ? base : undefined))
  const complete = levels.every(isFiniteNumber) && isFiniteNumber(final)
  const label = (step: WaterfallStep, i: number) => asText(step.label) ?? `Step ${i}`
  return (
    <>
      {complete ? (
        <StepChart values={levels} labels={rows.map(label)} final={final} />
      ) : (
        <p className="py-5 text-sm text-muted-foreground">Final estimate {formatFraction(final)} · Incomplete probability breakdown</p>
      )}
      <div className="border-y text-[13px]">
        {rows.map((row, i) => {
          const reason = asText(row.reason)
          const docs = asStringList(row.doc_ids)
          return (
            <div key={i} className="grid grid-cols-[1fr_auto_auto] items-baseline gap-x-4 gap-y-1 border-b py-2 last:border-0 md:grid-cols-[11rem_5rem_5rem_1fr_auto]">
              <span className="font-medium">{label(row, i)}</span>
              <span className="text-right font-mono">{i ? formatSignedPoints(row.delta_pts) : '—'}</span>
              <span className="text-right font-mono">{formatFraction(levels[i])}</span>
              <span className="col-span-full text-muted-foreground md:col-span-1 md:pl-4">
                {reason && reason === judgeReason ? <a href="#verdict" className="underline underline-offset-4">Judge’s reasoning ↓</a> : reason}
              </span>
              <span className="col-span-full font-mono text-xs break-all text-muted-foreground md:col-span-1 md:max-w-60 md:text-right">
                {docs.map(id => <a key={id} className="block hover:underline" href={'#doc-' + encodeURIComponent(id)}>{id}</a>)}
              </span>
            </div>
          )
        })}
      </div>
    </>
  )
}

function StepChart({ values, labels, final }: { values: number[]; labels: string[]; final: number }) {
  // Keep a nonzero scale for flat forecasts and use whole percentage point ticks.
  const low = Math.min(...values, final) * 100
  const high = Math.max(...values, final) * 100
  const interval = Math.max(1, Math.ceil((high - low) / 3))
  const bottom = Math.max(0, Math.min(100 - 4 * interval, Math.round((low + high) / 2) - 2 * interval))
  const y = (p: number) => 22 + (1 - (p * 100 - bottom) / (4 * interval)) * 128
  const width = 1000 / values.length
  const path = values.map((p, i) => `${i ? 'V' : 'M0 '}${y(p)} H${(i + 1) * width}`).join(' ') + ` V${y(final)}`
  return (
    <figure className="overflow-x-auto py-2" aria-label="Forecast waterfall">
      <div className="relative mr-[5.75rem] ml-8 h-[208px] sm:mr-44 sm:ml-12" style={{ minWidth: values.length * 54 }}>
        {[0, 1, 2, 3, 4].map(i => (
          <div key={i} className="absolute w-full border-t" style={{ top: 22 + i * 32 }}>
            <span className="absolute right-full -translate-y-1/2 pr-2 font-mono text-[11px] text-muted-foreground sm:pr-4">
              {bottom + (4 - i) * interval}%
            </span>
          </div>
        ))}
        <svg className="absolute h-[174px] w-full overflow-visible" viewBox="0 0 1000 174" preserveAspectRatio="none" aria-hidden="true">
          <path className="forecast-path" d={path} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
        {values.map((p, i) => (
          <div key={i} className="absolute top-0 text-center" style={{ left: i * width / 10 + '%', width: width / 10 + '%' }}>
            {i < values.length - 1 && <span className="absolute left-1/2 -translate-x-1/2 bg-background px-1 font-mono text-sm sm:text-base" style={{ top: y(p) - 27 }}>{formatFraction(p)}</span>}
            <span className="absolute top-[169px] left-0 w-full text-[10px] leading-tight tracking-tight sm:tracking-normal text-muted-foreground sm:text-[13px]">
              {labels[i] === 'Debate adjustment' ? 'Debate' : labels[i]}
              {i > 0 && <span className="ml-2 hidden font-mono text-foreground sm:inline">{formatSignedPoints(Math.round((p - values[i - 1]) * 10000) / 100)}</span>}
            </span>
          </div>
        ))}
        <div className="absolute left-full flex -translate-y-1/2 items-center" style={{ top: y(final) }}>
          <span className="-ml-1 size-2 rounded-full bg-foreground" />
          <span className="relative ml-2 font-mono text-[25px] font-medium tracking-[-0.06em] sm:ml-4 sm:text-[48px]">
            {formatFraction(final)}
            <span className="absolute top-full left-0 font-sans text-xs font-normal tracking-normal text-muted-foreground">Final</span>
          </span>
        </div>
      </div>
    </figure>
  )
}
