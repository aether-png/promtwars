import type { Claim, DocumentRecord } from '@/lib/api-types'
import { asStringList, asText, isFiniteNumber, isRecord } from '@/lib/format'
import { UnknownRecordList } from './unknown-record-list'

interface EvidenceListProps {
  claims: Claim[]
  documents: DocumentRecord[]
  movingDocIds: Set<string>
  heldOut: unknown[]
  rejectedClaims: unknown[]
  macro: unknown[]
}

export function traceClaim(id: number) {
  const row = document.getElementById('claim-' + id)
  if (!(row instanceof HTMLDetailsElement)) return
  document.querySelectorAll('[data-traced]').forEach(el => el.removeAttribute('data-traced'))
  row.open = true
  row.querySelector('summary')?.focus({ preventScroll: true })
  row.scrollIntoView({ block: 'center' })
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    row.getAnimations().forEach(animation => animation.cancel())
    row.animate([{ backgroundColor: 'color-mix(in srgb, var(--trace) 24%, transparent)' }, { backgroundColor: 'var(--card)' }], 850)
  }
  row.dataset.traced = 'true'
}

export function EvidenceList({ claims, documents, movingDocIds, heldOut, rejectedClaims, macro }: EvidenceListProps) {
  const columns = 'grid grid-cols-[3rem_1fr_3rem] sm:grid-cols-[3rem_1fr_25%_4rem] gap-x-2 items-baseline'
  return (
    <section className="pt-4 text-[13px]">
      <h3 className="flex items-baseline gap-4 text-base font-semibold">Evidence
        <span className="text-xs font-normal text-muted-foreground">{claims.length} accepted · {rejectedClaims.length} rejected · {heldOut.length} held out</span>
      </h3>
      <div className={columns + ' border-b py-2 text-xs text-muted-foreground'}>
        <span>ID</span><span>Claim</span><span className="hidden sm:block">Source</span><span className="text-right">Age</span>
      </div>
      {!claims.length && <p className="py-2 text-muted-foreground">No claims returned.</p>}
      {claims.map((claim, index) => (
        <details key={claim.i ?? index} id={isFiniteNumber(claim.i) ? 'claim-' + claim.i : undefined}
          onToggle={e => { if (!e.currentTarget.open) e.currentTarget.removeAttribute('data-traced') }}
          className="group border-b open:bg-card data-traced:text-[var(--trace)]">
          <summary className={columns + ' cursor-pointer list-none py-2 hover:bg-card'}>
            <span className="font-mono text-xs">{isFiniteNumber(claim.i) ? `[${String(claim.i).padStart(2, '0')}]` : '—'}</span>
            <span className="line-clamp-2 break-words group-open:line-clamp-none">{asText(claim.text) ?? 'Claim unavailable'}</span>
            <span className="col-start-2 row-start-2 font-mono text-xs break-all text-muted-foreground sm:col-start-3 sm:row-start-1">{asText(claim.doc_id)}</span>
            <span className="text-right font-mono text-xs">{isFiniteNumber(claim.age_days) ? claim.age_days + 'd' : '—'}</span>
          </summary>
          <div className="pr-3 pb-3 pl-14 text-foreground">
            <blockquote>{asText(claim.quote) ? '“' + claim.quote + '”' : 'No source quotation returned.'}</blockquote>
            <p className="mt-1 text-xs text-muted-foreground">{asText(claim.date)} {claim.doc_id && movingDocIds.has(claim.doc_id) && '· Document cited in a forecast adjustment'}</p>
          </div>
        </details>
      ))}
      {Object.entries({ 'Rejected claims': rejectedClaims, 'Held out': heldOut, 'Macro adjustments': macro }).map(([title, items]) => (
        <details key={title} className="border-b">
          <summary className="cursor-pointer py-2">{title} ({items.length})</summary>
          {items.map((item, i) => {
            if (!isRecord(item)) return <UnknownRecordList key={i} items={[item]} emptyText="" />
            const reason = asText(item.outcome) || asText(item.reason) || asStringList(item.reasons).join(' · ')
            return reason ? (
              <div key={i} className="border-t py-2">
                <span className="mr-3 font-mono text-xs text-muted-foreground">{asText(item.doc_id)}</span>
                {asText(item.text) ?? (isRecord(item.claim) ? asText(item.claim.text) : asText(item.claim))}
                <p className="text-muted-foreground">{reason}</p>
              </div>
            ) : <UnknownRecordList key={i} items={[item]} emptyText="" />
          })}
        </details>
      ))}
      <details className="border-b">
        <summary className="cursor-pointer py-2">Source documents ({documents.length})</summary>
        {documents.map((doc, i) => (
          <p id={'doc-' + doc.doc_id} key={i} className="scroll-mt-8 border-t py-2 break-words target:bg-card">
            <span className="mr-3 font-mono text-xs">{asText(doc.doc_id)}</span>
            {[asText(doc.type), asText(doc.tier), asText(doc.action), ...asStringList(doc.reasons)].filter(Boolean).join(' · ')}
          </p>
        ))}
      </details>
    </section>
  )
}
