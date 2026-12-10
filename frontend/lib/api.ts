export const API_BASE_URL = 'https://signal-in-the-noise-6gmt.onrender.com'

const REQUEST_TIMEOUT_MS = 75_000

export type SourceType = 'official' | 'news' | 'social'

export type ApiErrorKind = 'network' | 'timeout' | 'http' | 'invalid-response'

export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status?: number

  constructor(message: string, kind: ApiErrorKind, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
  }
}

export const NETWORK_ERROR_MESSAGE =
  'The browser could not complete the request to the API. This is most often a CORS block: the backend must send Access-Control-Allow-Origin for this site’s origin. A plain server outage looks different (an HTTP error status).'

function describeErrorBody(body: unknown): string | undefined {
  if (typeof body === 'string' && body.trim()) return body.trim().slice(0, 300)
  if (body && typeof body === 'object' && 'detail' in body) {
    const { detail } = body as { detail: unknown }
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail)) {
      const messages = detail
        .map((item) =>
          item && typeof item === 'object' && 'msg' in item ? String((item as { msg: unknown }).msg) : null,
        )
        .filter(Boolean)
      if (messages.length) return messages.join('; ')
    }
  }
  return undefined
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

async function readProgress(response: Response, progress: (stage: string) => void): Promise<unknown> {
  if (!response.body) throw new Error('No analysis response.')
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) throw new Error('Analysis ended before the result arrived.')
    buffer += value
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      const event = JSON.parse(line)
      if (event.error) throw new Error(event.error)
      if (event.result) return event.result
      if (typeof event.stage === 'string') progress(event.stage)
    }
  }
}

export async function requestApi(path: string, init?: RequestInit, progress?: (stage: string) => void): Promise<{ status: number; body: unknown }> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

  try {
    let response: Response
    try {
      response = await fetch(`${API_BASE_URL}${path}`, {
        ...init,
        signal: controller.signal,
        headers: { Accept: 'application/json', ...init?.headers },
      })
    } catch {
      if (controller.signal.aborted) {
        throw new ApiError('The server did not respond within 75 seconds. It may still be waking up.', 'timeout')
      }
      throw new ApiError(NETWORK_ERROR_MESSAGE, 'network')
    }

    const body = progress && response.ok && response.headers.get('content-type')?.includes('application/x-ndjson')
      ? await readProgress(response, progress)
      : await readBody(response)

    if (!response.ok) {
      const detail = describeErrorBody(body)
      const message =
        response.status === 503
          ? 'The server is unavailable (503). The free-tier service may be waking up; try again in a minute.'
          : `The server returned an error (HTTP ${response.status}).${detail ? ` ${detail}` : ''}`
      throw new ApiError(message, 'http', response.status)
    }

    return { status: response.status, body }
  } finally {
    clearTimeout(timer)
  }
}

export async function fetchJson<T>(path: string): Promise<T> {
  const { body } = await requestApi(path)
  if (!body || typeof body !== 'object') {
    throw new ApiError('The server responded, but the body was not JSON.', 'invalid-response')
  }
  return body as T
}

export function postAnalyze(payload: { ticker: string; text: string; source_type: SourceType }, progress: (stage: string) => void) {
  return requestApi('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
    body: JSON.stringify(payload),
  }, progress)
}

export const tickersKey = '/api/tickers'
export const portfolioKey = '/api/portfolio'
export const portfolioRefreshKey = '/api/portfolio?refresh=true'
export const analyzeKey = (ticker: string) => `/api/analyze/${encodeURIComponent(ticker)}`
export const explainKey = (ticker: string) => `/api/explain/${encodeURIComponent(ticker)}`
export const shocksKey = (ticker: string) => `/api/shocks?ticker=${encodeURIComponent(ticker)}`
export const shocksRefreshKey = (ticker: string) => `${shocksKey(ticker)}&refresh=true`
