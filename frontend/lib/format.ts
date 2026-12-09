export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : []
}

// Returns text only for string-like values, so an unexpected object is never rendered as React children.
export function asText(value: unknown): string | undefined {
  if (typeof value === 'string') return value.length > 0 ? value : undefined
  if (isFiniteNumber(value)) return String(value)
  return undefined
}

export function asStringList(value: unknown): string[] {
  return asArray<unknown>(value).filter((item): item is string => typeof item === 'string' && item.length > 0)
}

// Values returned as fractions (0.4584 -> 45.8%).
export function formatFraction(value: unknown, digits = 1): string {
  return isFiniteNumber(value) ? `${(value * 100).toFixed(digits)}%` : '—'
}

// Values already expressed in percent units (-12.0 -> -12.0%).
export function formatPercentPoints(value: unknown, digits = 1): string {
  return isFiniteNumber(value) ? `${value.toFixed(digits)}%` : '—'
}

export function formatSignedPoints(value: unknown, digits = 1): string {
  if (!isFiniteNumber(value)) return '—'
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(digits)} pts`
}

const rupeeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

export function formatRupees(value: unknown): string {
  return isFiniteNumber(value) ? rupeeFormatter.format(value) : '—'
}

export function formatCount(value: unknown): string {
  return isFiniteNumber(value) ? String(value) : '—'
}

export function formatLocalTime(date: Date): string {
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export function formatAge(days: unknown): string | null {
  if (!isFiniteNumber(days)) return null
  return days === 0 ? 'today' : `${days} day${days === 1 ? '' : 's'} old`
}

export function codePointLength(text: string): number {
  return Array.from(text).length
}
