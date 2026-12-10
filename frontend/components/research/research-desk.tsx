'use client'

import { useState } from 'react'
import useSWR, { SWRConfig } from 'swr'
import { tickersKey } from '@/lib/api'
import { pickDefaultTicker } from '@/lib/analysis'
import type { TickersResponse } from '@/lib/api-types'
import { asStringList } from '@/lib/format'
import { researchSwrOptions } from '@/lib/swr'
import { useSlowRequest } from '@/lib/use-slow-request'
import { ExplainerPanel } from './explainer-panel'
import { FeedSubmissionPanel } from './feed-submission-panel'
import { PortfolioPanel } from './portfolio-panel'
import { ErrorState, LoadingState } from './request-states'
import { ShockSuitePanel } from './shock-suite-panel'
import { SiteHeader } from './site-header'
import { ThesisPanel } from './thesis-panel'
import { TickerPicker } from './ticker-picker'

export function ResearchDesk() {
  return (
    <SWRConfig value={researchSwrOptions}>
      <ResearchDeskContent />
    </SWRConfig>
  )
}

function ResearchDeskContent() {
  const [selectedTicker, setSelectedTicker] = useState<string>()
  const tickers = useSWR<TickersResponse>(tickersKey)
  const tickersAreSlow = useSlowRequest(tickers.isLoading)

  const universe = asStringList(tickers.data?.universe)
  const heldTickers = asStringList(tickers.data?.portfolio)
  const activeTicker =
    selectedTicker && universe.includes(selectedTicker) ? selectedTicker : pickDefaultTicker(universe)

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader>
        {universe.length > 0 && (
          <TickerPicker
            universe={universe}
            heldTickers={heldTickers}
            activeTicker={activeTicker}
            onSelect={setSelectedTicker}
          />
        )}
      </SiteHeader>

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-4 px-4 pb-6 sm:px-6 lg:px-8">
        {tickers.isLoading && <LoadingState label="Loading the ticker universe…" isSlow={tickersAreSlow} />}
        {tickers.error && !tickers.isLoading && (
          <ErrorState error={tickers.error} onRetry={() => void tickers.mutate()} />
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {activeTicker && (
            <>
              <div className="min-w-0 lg:col-span-12">
                <ThesisPanel ticker={activeTicker} />
              </div>
              <div className="min-w-0 lg:col-span-12">
                <ExplainerPanel ticker={activeTicker} />
              </div>
              <div className="min-w-0 lg:col-span-7">
                <FeedSubmissionPanel key={activeTicker} ticker={activeTicker} />
              </div>
              <div className="min-w-0 lg:col-span-5">
                <ShockSuitePanel key={activeTicker} ticker={activeTicker} />
              </div>
            </>
          )}
          <div className="lg:col-span-12">
            <PortfolioPanel />
          </div>
        </div>
      </main>
    </div>
  )
}
