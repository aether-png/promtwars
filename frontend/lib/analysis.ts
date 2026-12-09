import type { SourceType } from '@/lib/api'
import type { WaterfallStep } from '@/lib/api-types'
import { isFiniteNumber, isRecord } from '@/lib/format'

export function pickDefaultTicker(universe: string[]): string | undefined {
  return universe.includes('DLF.NS') ? 'DLF.NS' : universe[0]
}

export function getMovingDocIds(steps: WaterfallStep[]): Set<string> {
  const docIds = new Set<string>()
  for (const step of steps) {
    if (!isFiniteNumber(step.delta_pts) || step.delta_pts === 0) continue
    if (!Array.isArray(step.doc_ids)) continue
    for (const docId of step.doc_ids) {
      if (typeof docId === 'string') docIds.add(docId)
    }
  }
  return docIds
}

export interface ProbabilityTransition {
  before: number
  after: number
  deltaPts: number
  causedBy: string[]
}

// Reads the backend's diff object directly (diff.before_prob / diff.after_prob are fractions).
export function findProbabilityTransition(body: unknown): ProbabilityTransition | null {
  if (!isRecord(body)) return null
  const diff = body.diff
  if (!isRecord(diff)) return null
  const before = diff.before_prob
  const after = diff.after_prob
  if (!isFiniteNumber(before) || !isFiniteNumber(after)) return null
  const deltaPts = isFiniteNumber(diff.delta_pts) ? diff.delta_pts : (after - before) * 100
  const causedBy = Array.isArray(diff.caused_by)
    ? diff.caused_by.filter((item): item is string => typeof item === 'string')
    : []
  return { before, after, deltaPts, causedBy }
}

export interface HeldOutChecklist {
  docId: string
  textPreview: string
  sourceType: string
  trustTier: string
  sourceTrusted: boolean
  corroborated: boolean
  priceReaction: boolean
  sanitizerReasons: string[]
  outcome: string
}

// Reads body.after.held_out — the quarantine checklist for anything the sanitiser rejected.
export function extractHeldOut(body: unknown): HeldOutChecklist[] {
  if (!isRecord(body)) return []
  const after = body.after
  if (!isRecord(after)) return []
  const heldOut = after.held_out
  if (!Array.isArray(heldOut)) return []
  return heldOut.flatMap((item): HeldOutChecklist[] => {
    if (!isRecord(item)) return []
    const checklist = isRecord(item.checklist) ? item.checklist : {}
    return [
      {
        docId: typeof item.doc_id === 'string' ? item.doc_id : 'unknown',
        textPreview: typeof item.text === 'string' ? item.text : '',
        sourceType: typeof checklist.source_type === 'string' ? checklist.source_type : 'unknown',
        trustTier: typeof checklist.trust_tier === 'string' ? checklist.trust_tier : 'unknown',
        sourceTrusted: checklist.source_trusted === true,
        corroborated: checklist.corroborated_by_other_docs === true,
        priceReaction: checklist.price_reaction_last_3_sessions === true,
        sanitizerReasons: Array.isArray(checklist.sanitizer_reasons)
          ? checklist.sanitizer_reasons.filter((reason): reason is string => typeof reason === 'string')
          : [],
        outcome: typeof item.outcome === 'string' ? item.outcome : '',
      },
    ]
  })
}

// Reads body.item.doc_id — the id the backend assigned to the submitted text.
export function extractDocId(body: unknown): string | null {
  if (!isRecord(body)) return null
  const item = body.item
  if (!isRecord(item)) return null
  return typeof item.doc_id === 'string' ? item.doc_id : null
}

export interface ResponseField {
  key: string
  value: string
}

export function summarizeResponseFields(body: unknown): ResponseField[] {
  if (!isRecord(body)) return []
  return Object.entries(body).flatMap(([key, value]): ResponseField[] => {
    if (typeof value === 'string') {
      return [{ key, value: value.length > 300 ? `${value.slice(0, 300)}...` : value }]
    }
    if (typeof value === 'number' || typeof value === 'boolean') {
      return [{ key, value: String(value) }]
    }
    if (Array.isArray(value) && value.every((item) => typeof item === 'string')) {
      return [{ key, value: value.length > 0 ? value.join(', ') : '(empty)' }]
    }
    return []
  })
}

export interface SubmissionEvent {
  id: string
  localTime: string
  ticker: string
  sourceType: SourceType
  preview: string
  outcome: 'received' | 'failed'
  message?: string
  body?: unknown
  transition: ProbabilityTransition | null
  refreshWarnings: string[]
}

export function describeError(error: unknown): string {
  return error instanceof Error ? error.message : 'An unexpected error occurred.'
}

export function previewText(text: string, maxChars = 90): string {
  const characters = Array.from(text)
  return characters.length > maxChars ? `${characters.slice(0, maxChars).join('')}...` : text
}
