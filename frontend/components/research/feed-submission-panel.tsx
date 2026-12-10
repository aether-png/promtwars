'use client'

import { type FormEvent, useEffect, useRef, useState } from 'react'
import { useSWRConfig } from 'swr'
import { Button } from '@/components/ui/button'
import { analyzeKey, postAnalyze, type SourceType } from '@/lib/api'
import { describeError, findProbabilityTransition, previewText, type SubmissionEvent } from '@/lib/analysis'
import { companyLabelFor, FEED_EXAMPLES, type FeedExample } from '@/lib/feed-examples'
import { codePointLength, formatLocalTime, isRecord } from '@/lib/format'
import { ResearchSection } from './research-section'
import { SubmissionHistory, SubmissionResult } from './submission-result'

const MIN_LENGTH = 3
const MAX_LENGTH = 4000
const MAX_EVENTS = 4

const SOURCE_OPTIONS: { value: SourceType; label: string }[] = [
  { value: 'official', label: 'Official (filing, results, transcript)' },
  { value: 'news', label: 'News' },
  { value: 'social', label: 'Social or forwarded message' },
]

export function FeedSubmissionPanel({ ticker }: { ticker: string }) {
  const { mutate } = useSWRConfig()
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [text, setText] = useState('')
  const [sourceType, setSourceType] = useState<SourceType>('news')
  const [stages, setStages] = useState<string[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [events, setEvents] = useState<SubmissionEvent[]>([])
  const [exampleNotice, setExampleNotice] = useState<string | null>(null)

  useEffect(() => {
    setStages([])
    setText('')
    setExampleNotice(null)
  }, [ticker])

  const trimmedText = text.trim()
  const length = codePointLength(trimmedText)
  const lengthProblem =
    length < MIN_LENGTH
      ? `Enter at least ${MIN_LENGTH} characters.`
      : length > MAX_LENGTH
        ? `Shorten by ${length - MAX_LENGTH} characters to submit.`
        : null
  const canSubmit = lengthProblem === null && !isSubmitting
  const latestEvent = events[0]

  function applyExample(example: FeedExample) {
    setText(example.buildText(companyLabelFor(ticker)))
    setSourceType(example.sourceType)
    setExampleNotice(`Filled the form with “${example.label}”. Review it, then submit.`)
    textareaRef.current?.focus()
  }

  async function submitFeedItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit) return

    setStages([])
    setIsSubmitting(true)
    const base = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      localTime: formatLocalTime(new Date()),
      ticker,
      sourceType,
      preview: previewText(trimmedText),
    }

    try {
      const { body } = await postAnalyze({ ticker, text: trimmedText, source_type: sourceType },
        stage => setStages(previous => [...previous, stage]))
      setStages(previous => [...previous, 'Done'])
      const transition = findProbabilityTransition(body)
      const after = isRecord(body) && isRecord(body.after) ? body.after : null
      const refreshResults = await Promise.allSettled([
        after?.waterfall && transition ? mutate(analyzeKey(ticker), { ...after, scenario: { before: transition.before } }, { revalidate: false }) : mutate(analyzeKey(ticker)),
      ])
      const refreshWarnings = refreshResults.flatMap((result) =>
        result.status === 'rejected'
          ? [`Analysis refresh failed: ${describeError(result.reason)}`]
          : [],
      )
      setEvents((previous) =>
        [{ ...base, outcome: 'received' as const, body, transition, refreshWarnings }, ...previous].slice(0, MAX_EVENTS),
      )
    } catch (caught) {
      setEvents((previous) =>
        [
          {
            ...base,
            outcome: 'failed' as const,
            message: describeError(caught),
            transition: null,
            refreshWarnings: [],
          },
          ...previous,
        ].slice(0, MAX_EVENTS),
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const lengthMessageId = 'feed-text-help'

  return (
    <ResearchSection
      id="feed"
      title="Test a claim"
      description={`Paste a tip, rumour, or headline. It is sent to the backend for ${ticker}, then the analysis and explainer refresh so you can see what changed.`}
    >
      <div className="space-y-6">
        <div>
          <p className="text-sm font-medium">Try an example</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {FEED_EXAMPLES.map((example) => (
              <Button key={example.id} type="button" variant="outline" size="sm" onClick={() => applyExample(example)}>
                {example.label}
              </Button>
            ))}
          </div>
          {exampleNotice && (
            <p aria-live="polite" className="mt-2 text-xs text-muted-foreground">
              {exampleNotice}
            </p>
          )}
        </div>

        <form onSubmit={submitFeedItem} className="space-y-4" noValidate>
          <div>
            <label htmlFor="feed-text" className="text-sm font-medium">
              Feed item text
            </label>
            <textarea
              id="feed-text"
              ref={textareaRef}
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={5}
              aria-invalid={text.length > 0 && lengthProblem !== null}
              aria-describedby={lengthMessageId}
              className="mt-1.5 w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm leading-relaxed focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            />
            <p id={lengthMessageId} className="mt-1.5 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
              <span className={text.length > 0 && lengthProblem ? 'text-destructive' : undefined}>
                {lengthProblem ?? 'Ready to submit.'}
              </span>
              <span className="font-mono tabular-nums">
                {length} / {MAX_LENGTH}
              </span>
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="source-type" className="text-sm font-medium">
                Source type
              </label>
              <select
                id="source-type"
                value={sourceType}
                onChange={(event) => setSourceType(event.target.value as SourceType)}
                className="mt-1.5 h-9 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {SOURCE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" disabled={!canSubmit}>
              {isSubmitting ? 'Submitting…' : 'Submit to analyzer'}
            </Button>
          </div>
        </form>

        <div role="status" className="flex flex-wrap gap-3 text-xs text-muted-foreground">
          {isSubmitting && !stages.length && 'Waiting for analysis…'}
          {stages.map((stage, i) => (
            <span key={stage} className="last:text-foreground">
              {i < stages.length - 1 || stage === 'Done' ? '✓ ' : isSubmitting ? '› ' : '× '}{stage}
            </span>
          ))}
        </div>
        {!isSubmitting && latestEvent && (
          <div className="space-y-6">
            <SubmissionResult event={latestEvent} />
            <SubmissionHistory events={events} />
          </div>
        )}
      </div>
    </ResearchSection>
  )
}
