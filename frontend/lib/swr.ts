import type { SWRConfiguration } from 'swr'
import { fetchJson } from '@/lib/api'

// The backend may be asleep; retries are manual so a slow server is never flooded.
export const researchSwrOptions: SWRConfiguration = {
  fetcher: <T,>(path: string) => fetchJson<T>(path),
  revalidateOnFocus: false,
  revalidateOnReconnect: false,
  shouldRetryOnError: false,
}
