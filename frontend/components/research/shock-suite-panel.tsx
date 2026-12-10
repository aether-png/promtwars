'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Button } from '@/components/ui/button'
import { fetchJson, shocksKey, shocksRefreshKey } from '@/lib/api'
import type { ShockResult, ShocksResponse } from '@/lib/api-types'
import { asText, isFiniteNumber } from '@/lib/format'
import { useSlowRequest } from '@/lib/use-slow-request'
import { RawDataDisclosure } from './raw-data-disclosure'
import { ErrorState, LoadingState } from './request-states'
import { ResearchSection } from './research-section'
import { StatusChip } from './status-chip'

export function ShockSuitePanel({ ticker }: { ticker: string }) {
  const { data, error, isLoading, mutate } = useSWR<ShocksResponse>(shocksKey(ticker))
  const [isRerunning, setIsRerunning] = useState(false)
  const [rerunError, setRerunError] = useState<unknown>(null)
  const [run, setRun] = useState(0)
  const isSlow = useSlowRequest(isLoading || isRerunning)

  async function rerunSuite() {
    setIsRerunning(true)
    setRerunError(null)
    try {
      await mutate(fetchJson<ShocksResponse>(shocksRefreshKey(ticker)), { revalidate: false })
      setRun(n => n + 1)
    } catch (caught) {
      setRerunError(caught)
    } finally {
      setIsRerunning(false)
    }
  }

  return (
    <ResearchSection
      id="shocks"
      title="Shock suite"
      description="Adversarial inputs the analyzer is tested against: fake news, injected instructions, and deliberate traps."
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="outline" size="sm" onClick={() => void rerunSuite()} disabled={isRerunning || isLoading}>
            {isRerunning ? 'Re-running suite…' : 'Re-run shock suite'}
          </Button>
          {isRerunning && <p className="text-xs text-muted-foreground">The server may take a while to re-run the suite.</p>}
        </div>

        {isLoading && <LoadingState label={`Loading shock suite for ${ticker}…`} isSlow={isSlow} />}
        {isRerunning && !isLoading && <LoadingState label="Re-running the shock suite…" isSlow={isSlow} />}
        {error && !isLoading && <ErrorState error={error} onRetry={() => void mutate()} />}
        {rerunError != null && <ErrorState error={rerunError} onRetry={() => void rerunSuite()} isRetrying={isRerunning} />}
        {data && <ShockContent suite={data} run={run} />}
      </div>
    </ResearchSection>
  )
}

function ShockContent({ suite, run }: { suite: ShocksResponse; run: number }) {
  const results = Array.isArray(suite.results) ? suite.results : []
  const note = asText(suite.note)

  return (
    <div className="space-y-5">
      <ShockSummary passed={suite.passed} total={suite.total} />
      {note && <p className="text-sm text-muted-foreground text-pretty">{note}</p>}

      {results.length === 0 ? (
        <p className="text-sm text-muted-foreground">No shock results were returned.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] text-left text-sm">
            <caption className="sr-only">Shock suite results</caption>
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th scope="col" className="py-2 pr-3 font-medium">Test</th>
                <th scope="col" className="py-2 pr-3 font-medium">Result</th>
                <th scope="col" className="py-2 font-medium">Detail</th>
              </tr>
            </thead>
            <tbody>
              {results.map((result, index) => (
                <ShockRow run={run} index={index} key={`${result.name ?? 'test'}-${index}`} result={result} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <RawDataDisclosure label="Debug data: shock suite response" data={suite} />
    </div>
  )
}

function ShockSummary({ passed, total }: { passed?: number; total?: number }) {
  if (!isFiniteNumber(passed) || !isFiniteNumber(total)) {
    return <p className="text-sm text-muted-foreground">Pass count not returned.</p>
  }
  if (total === 0) return <p className="text-sm text-muted-foreground">No checks were run.</p>

  const failed = total - passed
  return (
    <div className="space-y-2">
      <p className="font-mono text-3xl tabular-nums">
        {passed} / {total} <span className="text-base text-muted-foreground">passed</span>
      </p>
      <StatusChip tone={failed === 0 ? 'positive' : 'negative'}>
        {failed === 0 ? 'All returned checks passed' : `${failed} did not pass`}
      </StatusChip>
    </div>
  )
}

function ShockRow({ result, run, index }: { result: ShockResult; run: number; index: number }) {
  const tone = result.passed === true ? 'positive' : result.passed === false ? 'negative' : 'neutral'
  const label = result.passed === true ? 'Passed' : result.passed === false ? 'Failed' : 'Not reported'
  const observed = asText(result.observed)
  const expected = asText(result.expected)

  return (
    <tr className="border-b border-border align-top">
      <td className="py-1.5 pr-3">
        <p className="font-medium">{asText(result.name) ?? 'Unnamed test'}</p>
        {asText(result.attack_type) && (
          <p className="mt-0.5 font-mono text-xs text-muted-foreground">{result.attack_type}</p>
        )}
      </td>
      <td className="py-1.5 pr-3">
        <span key={run} className={run ? 'shock-result' : undefined} style={{ animationDelay: index * 55 + 'ms' }}>
          <StatusChip tone={tone}>{label}</StatusChip>
        </span>
      </td>
      <td className="py-1.5 text-muted-foreground text-pretty">
        {observed && <p>Observed: {observed}</p>}
        {expected && <p>Expected: {expected}</p>}
      </td>
    </tr>
  )
}
