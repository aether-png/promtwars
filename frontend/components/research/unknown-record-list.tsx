import { isRecord } from '@/lib/format'

function renderValue(value: unknown): string {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

// Renders arrays whose item shape is not confirmed by the API, showing each key the item actually has.
export function UnknownRecordList({ items, emptyText }: { items: unknown[]; emptyText: string }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{emptyText}</p>

  return (
    <ul className="space-y-2">
      {items.map((item, index) => (
        <li key={index} className="rounded-md border border-border p-3 text-sm">
          {isRecord(item) ? (
            <dl className="grid gap-1">
              {Object.entries(item).map(([key, value]) => (
                <div key={key} className="grid grid-cols-[minmax(0,7rem)_1fr] gap-3">
                  <dt className="font-mono text-xs text-muted-foreground break-all">{key}</dt>
                  <dd className="min-w-0 break-words">{renderValue(value)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <span className="break-words">{renderValue(item)}</span>
          )}
        </li>
      ))}
    </ul>
  )
}
