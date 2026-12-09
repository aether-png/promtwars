export function RawDataDisclosure({ label, data }: { label: string; data: unknown }) {
  if (data === undefined) return null

  return (
    <details className="rounded-md border border-border bg-background">
      <summary className="cursor-pointer px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground">
        {label}
      </summary>
      <pre className="max-h-80 overflow-auto border-t border-border p-3 font-mono text-xs leading-relaxed text-muted-foreground">
        {JSON.stringify(data, null, 2)}
      </pre>
    </details>
  )
}
