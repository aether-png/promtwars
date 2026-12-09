import { LoaderCircle, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ApiError, NETWORK_ERROR_MESSAGE } from '@/lib/api'

interface LoadingStateProps {
  label: string
  isSlow: boolean
}

export function LoadingState({ label, isSlow }: LoadingStateProps) {
  return (
    <div role="status" className="flex items-start gap-3 py-4 text-sm text-muted-foreground">
      <LoaderCircle className="mt-0.5 size-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
      <div className="space-y-1">
        <p>{label}</p>
        {isSlow && <p>Waking up the server; this can take up to a minute.</p>}
      </div>
    </div>
  )
}

interface ErrorStateProps {
  error: unknown
  onRetry: () => void
  isRetrying?: boolean
}

export function ErrorState({ error, onRetry, isRetrying = false }: ErrorStateProps) {
  const isNetworkError = error instanceof ApiError && error.kind === 'network'
  const message =
    error instanceof ApiError ? error.message : 'Something went wrong while loading this section.'

  return (
    <div role="alert" className="space-y-3 rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm">
      <div className="flex items-start gap-2">
        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-medium">{isNetworkError ? 'Request blocked or unreachable' : 'This section could not load'}</p>
          <p className="text-muted-foreground text-pretty">{message}</p>
          {isNetworkError && <p className="text-muted-foreground text-pretty">{NETWORK_ERROR_MESSAGE}</p>}
        </div>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry} disabled={isRetrying}>
        Retry
      </Button>
    </div>
  )
}
