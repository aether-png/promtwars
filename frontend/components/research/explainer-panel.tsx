'use client'

import useSWR from 'swr'
import { explainKey } from '@/lib/api'
import type { ExplainResponse } from '@/lib/api-types'
import { asStringList, asText } from '@/lib/format'
import { useSlowRequest } from '@/lib/use-slow-request'
import { RawDataDisclosure } from './raw-data-disclosure'
import { ErrorState, LoadingState } from './request-states'
import { ResearchSection } from './research-section'
import { StatusChip } from './status-chip'

export function ExplainerPanel({ ticker }: { ticker: string }) {
  const { data, error, isLoading, mutate } = useSWR<ExplainResponse>(explainKey(ticker))
  const isSlow = useSlowRequest(isLoading)

  return (
    <ResearchSection
      id="explainer"
      title="Plain-language explainer"
      description="The same estimate, summarized for a reader who has not seen the charts."
    >
      {isLoading && <LoadingState label={`Loading explainer for ${ticker}…`} isSlow={isSlow} />}
      {error && !isLoading && <ErrorState error={error} onRetry={() => void mutate()} />}
      {data && <ExplainerContent explain={data} />}
    </ResearchSection>
  )
}

function ExplainerContent({ explain }: { explain: ExplainResponse }) {
  const headline = asText(explain.headline)
  const explanation = asText(explain.explanation)
  const watch = asStringList(explain.watch)
  const source = asText(explain.source)
  const disclosure = asText(explain.disclosure)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {source === 'template' ? (
          <StatusChip tone="neutral">Fallback mode</StatusChip>
        ) : (
          source && <span className="font-mono text-xs text-muted-foreground">source: {source}</span>
        )}
      </div>

      {headline ? (
        <h3 className="text-xl font-semibold leading-snug text-balance">{headline}</h3>
      ) : (
        <p className="text-sm text-muted-foreground">No headline was returned.</p>
      )}

      {explanation && <p className="text-sm leading-relaxed text-pretty">{explanation}</p>}

      {watch.length > 0 && (
        <div>
          <h4 className="text-sm font-medium">What to watch</h4>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {watch.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      )}

      {disclosure && <p className="text-xs leading-relaxed text-muted-foreground text-pretty">{disclosure}</p>}

      <RawDataDisclosure label="Debug data: explainer response" data={explain} />
    </div>
  )
}
