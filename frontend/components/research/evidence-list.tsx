import type { Claim, DocumentRecord } from '@/lib/api-types'
import { asStringList, asText, formatAge } from '@/lib/format'
import { cn } from '@/lib/utils'
import { UnknownRecordList } from './unknown-record-list'

interface EvidenceListProps {
  claims: Claim[]
  documents: DocumentRecord[]
  movingDocIds: Set<string>
  heldOut: unknown[]
  rejectedClaims: unknown[]
  macro: unknown[]
}

export function EvidenceList({
  claims,
  documents,
  movingDocIds,
  heldOut,
  rejectedClaims,
  macro,
}: EvidenceListProps) {
  const heldAndRejectedCount = heldOut.length + rejectedClaims.length + macro.length

  return (
    <div className="space-y-6">
      <div>
        <h4 className="text-sm font-medium">
          Claims and sources <span className="font-normal text-muted-foreground">({claims.length})</span>
        </h4>
        {claims.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No claims were returned for this ticker.</p>
        ) : (
          <ol className="mt-3 space-y-3">
            {claims.map((claim, index) => {
              const moved = claim.doc_id !== undefined && movingDocIds.has(claim.doc_id)
              const age = formatAge(claim.age_days)
              const quote = asText(claim.quote)
              return (
                <li
                  key={`${claim.doc_id ?? 'claim'}-${claim.i ?? index}`}
                  className={cn('rounded-md border border-border p-3', moved && 'border-primary/60 bg-primary/5')}
                >
                  <p className="text-sm text-pretty">{asText(claim.text) ?? '(claim text not returned)'}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-muted-foreground">
                    {claim.i !== undefined && <span>Claim {claim.i}</span>}
                    {asText(claim.doc_id) && <span className="break-all">{claim.doc_id}</span>}
                    {asText(claim.date) && <span>{claim.date}</span>}
                    {age && <span>{age}</span>}
                    {moved && <span className="text-primary">cited by a step that moved the estimate</span>}
                  </div>
                  {quote && (
                    <blockquote className="mt-2 border-l border-border pl-3 text-sm text-muted-foreground text-pretty">
                      <span className="mb-0.5 block text-xs font-medium">Source quote</span>
                      {quote}
                    </blockquote>
                  )}
                </li>
              )
            })}
          </ol>
        )}
        {movingDocIds.size > 0 && (
          <p className="mt-3 text-xs text-muted-foreground text-pretty">
            Highlighted claims cite a document used by a step that moved the estimate. This shows association, not
            proven causation.
          </p>
        )}
      </div>

      <div>
        <h4 className="text-sm font-medium">
          Documents <span className="font-normal text-muted-foreground">({documents.length})</span>
        </h4>
        {documents.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No documents were returned.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border rounded-md border border-border">
            {documents.map((doc, index) => {
              const reasons = asStringList(doc.reasons)
              const keep = asText(doc.action) === 'keep'
              return (
                <li key={`${doc.doc_id ?? 'doc'}-${index}`} className="space-y-1 p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-mono text-xs break-all">{asText(doc.doc_id) ?? '(no id)'}</span>
                    {asText(doc.type) && <span className="text-xs text-muted-foreground">{doc.type}</span>}
                    {asText(doc.tier) && <span className="text-xs text-muted-foreground">tier: {doc.tier}</span>}
                    {asText(doc.action) && (
                      <span className={cn('text-xs', keep ? 'text-muted-foreground' : 'text-destructive')}>
                        {doc.action}
                      </span>
                    )}
                  </div>
                  {reasons.length > 0 && <p className="text-xs text-muted-foreground">{reasons.join('; ')}</p>}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <details className="rounded-md border border-border">
        <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground">
          Held out, rejected and macro items ({heldAndRejectedCount})
        </summary>
        <div className="space-y-4 border-t border-border p-3">
          <div>
            <h5 className="mb-2 text-xs font-medium text-muted-foreground">Held out</h5>
            <UnknownRecordList items={heldOut} emptyText="None returned." />
          </div>
          <div>
            <h5 className="mb-2 text-xs font-medium text-muted-foreground">Rejected claims</h5>
            <UnknownRecordList items={rejectedClaims} emptyText="None returned." />
          </div>
          <div>
            <h5 className="mb-2 text-xs font-medium text-muted-foreground">Macro</h5>
            <UnknownRecordList items={macro} emptyText="None returned." />
          </div>
        </div>
      </details>
    </div>
  )
}
