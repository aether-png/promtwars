'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Button } from '@/components/ui/button'
import { fetchJson, portfolioKey, portfolioRefreshKey } from '@/lib/api'
import type { PortfolioPosition, PortfolioResponse, StressTest } from '@/lib/api-types'
import { asArray, asStringList, asText, formatFraction, formatPercentPoints, formatRupees, isFiniteNumber, isRecord } from '@/lib/format'
import { useSlowRequest } from '@/lib/use-slow-request'
import { RawDataDisclosure } from './raw-data-disclosure'
import { ErrorState, LoadingState } from './request-states'
import { ResearchSection } from './research-section'
import { StatusChip } from './status-chip'

export function PortfolioPanel() {
  const { data, error, isLoading, mutate } = useSWR<PortfolioResponse>(portfolioKey)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState<unknown>(null)
  const isSlow = useSlowRequest(isLoading || isRefreshing)

  async function refreshPortfolio() {
    setIsRefreshing(true)
    setRefreshError(null)
    try {
      await mutate(fetchJson<PortfolioResponse>(portfolioRefreshKey), { revalidate: false })
    } catch (caught) {
      setRefreshError(caught)
    } finally {
      setIsRefreshing(false)
    }
  }

  return (
    <ResearchSection
      id="portfolio"
      title="Paper portfolio stress test"
      description="A simulated portfolio built from the forecasts, with position limits and historical stress scenarios. Paper only."
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">Refreshing re-runs the portfolio on the server.</p>
          <Button variant="outline" size="sm" onClick={() => void refreshPortfolio()} disabled={isRefreshing || isLoading}>
            {isRefreshing ? 'Refreshing…' : 'Refresh portfolio'}
          </Button>
        </div>

        {isLoading && <LoadingState label="Loading portfolio…" isSlow={isSlow} />}
        {isRefreshing && <LoadingState label="Refreshing the portfolio on the server…" isSlow={isSlow} />}
        {error && !isLoading && <ErrorState error={error} onRetry={() => void mutate()} />}
        {refreshError != null && <ErrorState error={refreshError} onRetry={() => void refreshPortfolio()} isRetrying={isRefreshing} />}
        {data && <PortfolioContent portfolio={data} />}
      </div>
    </ResearchSection>
  )
}

function PortfolioContent({ portfolio }: { portfolio: PortfolioResponse }) {
  const positions = asArray<PortfolioPosition>(portfolio.positions)
  const stressTests = asArray<StressTest>(portfolio.stress_tests)
  const limits = isRecord(portfolio.limits) ? Object.entries(portfolio.limits) : []
  const notes = asStringList(portfolio.notes)
  const method = asText(portfolio.method)
  const disclosure = asText(portfolio.disclosure)

  return (
    <div className="space-y-8">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryTile label="Capital" value={formatRupees(portfolio.capital)} />
        <SummaryTile label="Positions" value={positions.length > 0 ? String(positions.length) : '—'} />
        <SummaryTile label="Cash weight" value={formatFraction(portfolio.cash_weight)} />
        <SummaryTile label="Cash" value={formatRupees(portfolio.cash_rupees)} />
      </dl>

      {positions.length === 0 ? (
        <p className="text-sm text-muted-foreground">No positions were returned.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <caption className="sr-only">Paper portfolio positions</caption>
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th scope="col" className="py-2 pr-3 font-medium">Ticker</th>
                <th scope="col" className="py-2 pr-3 font-medium">Sector</th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">Forecast</th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">Weight</th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">Value</th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">Worst 4-wk drop</th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">Max drawdown 12m</th>
                <th scope="col" className="py-2 font-medium">Limits applied</th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {positions.map((position, index) => (
                <PositionRow key={`${position.ticker ?? 'position'}-${index}`} position={position} />
              ))}
              <tr className="border-b border-border text-muted-foreground">
                <th scope="row" className="py-3 pr-3 text-left font-sans font-medium text-foreground">Cash</th>
                <td className="py-3 pr-3 font-sans">—</td>
                <td className="py-3 pr-3 text-right">—</td>
                <td className="py-3 pr-3 text-right">{formatFraction(portfolio.cash_weight)}</td>
                <td className="py-3 pr-3 text-right">{formatRupees(portfolio.cash_rupees)}</td>
                <td className="py-3 pr-3 text-right">—</td>
                <td className="py-3 pr-3 text-right">—</td>
                <td className="py-3 font-sans">—</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {limits.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium">Position limits</h3>
          <ul className="flex flex-wrap gap-2">
            {limits.map(([key, value]) => (
              <li key={key} className="rounded-md border border-border px-2.5 py-1 font-mono text-xs text-muted-foreground">
                {key.replaceAll('_', ' ')}: {isFiniteNumber(value) ? formatFraction(value, 0) : String(value ?? '—')}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-3">
        <h3 className="text-sm font-medium">Stress tests</h3>
        {stressTests.length === 0 ? (
          <p className="text-sm text-muted-foreground">No stress tests were returned.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {stressTests.map((test, index) => (
              <StressTestItem key={`${test.name ?? 'stress'}-${index}`} test={test} />
            ))}
          </ul>
        )}
      </div>

      {(method || notes.length > 0 || disclosure) && (
        <details className="rounded-md border border-border">
          <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground">
            Method, notes and disclosure
          </summary>
          <div className="space-y-3 border-t border-border p-3 text-sm text-muted-foreground text-pretty">
            {method && <p>{method}</p>}
            {notes.map((note) => (
              <p key={note}>{note}</p>
            ))}
            {disclosure && <p className="text-xs">{disclosure}</p>}
          </div>
        </details>
      )}

      <RawDataDisclosure label="Debug data: portfolio response" data={portfolio} />
    </div>
  )
}

function SummaryTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-mono text-base tabular-nums">{value}</dd>
    </div>
  )
}

function PositionRow({ position }: { position: PortfolioPosition }) {
  const limits = asStringList(position.limits_applied)
  return (
    <tr className="border-b border-border">
      <th scope="row" className="py-3 pr-3 text-left font-sans font-medium">{asText(position.ticker) ?? '—'}</th>
      <td className="py-3 pr-3 font-sans text-muted-foreground">{asText(position.sector) ?? '—'}</td>
      <td className="py-3 pr-3 text-right">{formatFraction(position.prob)}</td>
      <td className="py-3 pr-3 text-right">{formatFraction(position.weight)}</td>
      <td className="py-3 pr-3 text-right">{formatRupees(position.rupees)}</td>
      <td className="py-3 pr-3 text-right">{formatPercentPoints(position.worst_4w_drop_pct)}</td>
      <td className="py-3 pr-3 text-right">{formatPercentPoints(position.max_drawdown_12m_pct)}</td>
      <td className="py-3 font-sans text-xs text-muted-foreground">{limits.length > 0 ? limits.join(', ') : '—'}</td>
    </tr>
  )
}

function StressTestItem({ test }: { test: StressTest }) {
  const withinLimit = test.within_limit
  const tone = withinLimit === true ? 'positive' : withinLimit === false ? 'negative' : 'neutral'
  const label = withinLimit === true ? 'Within limit' : withinLimit === false ? 'Over limit' : 'Informational'

  return (
    <li className="space-y-2 rounded-md border border-border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-sm font-medium text-pretty">{asText(test.name) ?? 'Unnamed scenario'}</p>
        <StatusChip tone={tone}>{label}</StatusChip>
      </div>
      <p className="font-mono text-sm tabular-nums">
        Loss: {formatPercentPoints(test.loss_pct)}
        <span className="text-muted-foreground"> · {formatRupees(test.loss_rupees)}</span>
      </p>
    </li>
  )
}
