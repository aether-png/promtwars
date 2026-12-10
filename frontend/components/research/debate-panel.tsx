import type { Claim, DebatePoint, JudgeVerdict } from '@/lib/api-types'
import { asArray, asText, formatSignedPoints, isFiniteNumber } from '@/lib/format'
import { traceClaim } from './evidence-list'

interface DebatePanelProps {
  bull: DebatePoint[]
  bear: DebatePoint[]
  risk: DebatePoint[]
  judge?: JudgeVerdict
  claims: Claim[]
}

export function DebatePanel({ bull, bear, risk, judge, claims }: DebatePanelProps) {
  const available = new Set(claims.map(c => c.i))
  function citations(ids?: number[]) {
    return asArray<number>(ids).filter(isFiniteNumber).map(id => (
      <button key={id} type="button" onClick={() => traceClaim(id)} disabled={!available.has(id)}
        aria-label={available.has(id) ? `Trace claim ${id}` : `Claim ${id} unavailable`}
        className="ml-1 cursor-pointer font-mono text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline disabled:cursor-default disabled:line-through">
        [{String(id).padStart(2, '0')}]
      </button>
    ))
  }
  return (
    <>
      <section id="verdict" className="grid scroll-mt-4 gap-2 border-b py-4 md:grid-cols-[11rem_1fr] md:gap-4">
        <h3 className="text-sm font-semibold">Judge’s reasoning
          <span className="ml-2 font-mono text-xs font-normal text-muted-foreground md:mt-1 md:ml-0 md:block">{formatSignedPoints(judge?.adjustment_pts)}</span>
        </h3>
        <p className="max-w-[105ch] text-sm leading-[1.55]">{asText(judge?.reason) ?? 'No reasoning returned.'} {citations(judge?.claim_ids)}</p>
      </section>
      <div className="grid divide-y border-b py-2 md:grid-cols-3 md:divide-x md:divide-y-0 md:py-4">
        {Object.entries({ Bull: bull, Bear: bear, Risk: risk }).map(([title, points]) => (
          <section key={title} className="min-w-0 py-2 md:px-5 md:py-0 md:first:pl-0 md:last:pr-0">
            <h3 className="mb-1 text-sm font-semibold">{title}</h3>
            <ul className="divide-y divide-border/70 text-[13px] leading-5">
              {!points.length && <li className="text-muted-foreground">None returned.</li>}
              {points.map((item, i) => (
                <li key={i} className="flex items-start justify-between gap-1 py-1.5">
                  <Argument text={asText(item.point) ?? 'No argument returned.'} />
                  <span className="flex max-w-[5rem] shrink-0 flex-wrap justify-end">{citations(item.claim_ids)}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}

function Argument({ text }: { text: string }) {
  if (text.length < 85) return <span>{text}</span>
  return (
    <details className="group min-w-0">
      <summary className="flex cursor-pointer list-none gap-1 hover:underline group-open:hidden" aria-label={'Expand argument: ' + text}>
        <span className="line-clamp-2">{text}</span>
        <span aria-hidden="true" className="text-muted-foreground">⌄</span>
      </summary>
      <p>{text}</p>
      <button type="button" className="cursor-pointer text-xs text-muted-foreground underline" onClick={e => e.currentTarget.closest('details')?.removeAttribute('open')}>Show less</button>
    </details>
  )
}
