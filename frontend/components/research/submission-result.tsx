import { AnimatedPercent } from './animated-percent'
import { RawDataDisclosure } from './raw-data-disclosure'
import {
  extractDocId,
  extractHeldOut,
  summarizeResponseFields,
  type SubmissionEvent,
} from '@/lib/analysis'
import { formatFraction } from '@/lib/format'

export function SubmissionResult({ event }: { event: SubmissionEvent }) {
  if (event.outcome === 'failed') {
    return (
      <div role="alert" className="space-y-1 rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm">
        <p className="font-medium">Submission failed</p>
        <p className="text-muted-foreground text-pretty">{event.message}</p>
      </div>
    )
  }

  const fields = summarizeResponseFields(event.body)
  const transition = event.transition
  const heldOut = extractHeldOut(event.body)
  const docId = extractDocId(event.body)
  const wasAccepted = heldOut.length === 0

  return (
    <div className="space-y-4 rounded-md border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">
          Latest response{' '}
          <span className="font-normal text-muted-foreground">
            · {event.ticker} · {event.localTime} local
          </span>
        </p>
        {docId && (
          <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground">{docId}</span>
        )}
      </div>

      {heldOut.length > 0 && (
        <div className="space-y-3">
          {heldOut.map((item) => (
            <div
              key={item.docId}
              className="space-y-2 rounded-md border border-destructive/40 bg-destructive/10 p-3"
            >
              <p className="text-sm font-semibold text-destructive">Held out — never shown to any agent</p>
              <ul className="space-y-1 text-sm">
                <li>{item.sourceTrusted ? '✓' : '✗'} Source trusted ({item.sourceType}, tier: {item.trustTier})</li>
                <li>{item.corroborated ? '✓' : '✗'} Corroborated by another document</li>
                <li>{item.priceReaction ? '✓' : '✗'} Price/volume reaction observed</li>
                {item.sanitizerReasons.map((reason) => (
                  <li key={reason} className="text-destructive">✗ {reason}</li>
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">{item.outcome}</p>
            </div>
          ))}
        </div>
      )}

      {wasAccepted && transition && (
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Probability, before → after</p>
          <p className="mt-1 font-mono text-3xl tabular-nums">
            <span className="text-muted-foreground">{formatFraction(transition.before)}</span>{' '}
            <span aria-hidden="true">→</span>{' '}
            <AnimatedPercent value={transition.after} from={transition.before} />
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {transition.deltaPts === 0
              ? 'No change.'
              : `${transition.deltaPts > 0 ? '+' : ''}${transition.deltaPts.toFixed(1)}pp`}
            {transition.causedBy.length > 0 && (
              <> — caused by <span className="font-mono text-xs">{transition.causedBy.join(', ')}</span></>
            )}
          </p>
        </div>
      )}

      {wasAccepted && !transition && (
        <p className="text-sm text-muted-foreground">Item accepted; no probability change reported.</p>
      )}

      {fields.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground">Other top-level fields</summary>
          <dl className="mt-2 grid gap-2">
            {fields.map((field) => (
              <div key={field.key} className="grid grid-cols-[minmax(0,10rem)_1fr] gap-3">
                <dt className="font-mono text-xs text-muted-foreground break-all">{field.key}</dt>
                <dd className="break-words">{field.value}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}

      {event.refreshWarnings.map((warning) => (
        <p key={warning} role="alert" className="text-sm text-destructive">
          {warning}
        </p>
      ))}

      <RawDataDisclosure label="Debug data: submission response" data={event.body} />
    </div>
  )
}

export function SubmissionHistory({ events }: { events: SubmissionEvent[] }) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium">
        Session history <span className="font-normal text-muted-foreground">(last {events.length}, in memory only)</span>
      </h3>
      <ol className="divide-y divide-border rounded-md border border-border">
        {events.map((event) => {
          const heldOut = extractHeldOut(event.body)
          const docId = extractDocId(event.body)
          const verdict =
            event.outcome === 'failed'
              ? 'request failed'
              : heldOut.length > 0
                ? 'held out'
                : 'accepted'
          return (
            <li key={event.id} className="space-y-1 p-3 text-sm">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 font-mono text-xs text-muted-foreground">
                <span>{event.localTime}</span>
                <span>{event.ticker}</span>
                <span>{event.sourceType}</span>
                <span>{verdict}</span>
                {docId && <span>{docId}</span>}
              </div>
              <p className="break-words">{event.preview}</p>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
