'use client'

import useSWR from 'swr'
import { analyzeKey } from '@/lib/api'
import type { AnalyzeResponse, Claim, WaterfallStep } from '@/lib/api-types'
import { getMovingDocIds } from '@/lib/analysis'
import { asArray, asText, formatFraction, formatRupees, isFiniteNumber } from '@/lib/format'
import { useSlowRequest } from '@/lib/use-slow-request'
import { DebatePanel } from './debate-panel'
import { EvidenceList } from './evidence-list'
import { ProbabilityWaterfall } from './probability-waterfall'
import { RawDataDisclosure } from './raw-data-disclosure'
import { ErrorState, LoadingState } from './request-states'

export function ThesisPanel({ ticker }: { ticker: string }) {
  const { data, error, isLoading, mutate } = useSWR<AnalyzeResponse>(analyzeKey(ticker))
  const isSlow = useSlowRequest(isLoading)
  return (
    <section id="thesis" aria-label="Analysis" className="min-w-0 scroll-mt-2">
      {isLoading && <LoadingState label={`Loading analysis for ${ticker}…`} isSlow={isSlow} />}
      {error && !isLoading && <ErrorState error={error} onRetry={() => void mutate()} />}
      {data && <ThesisContent reset={() => void mutate()} key={ticker} ticker={ticker} analysis={data} />}
    </section>
  )
}

function signed(value: unknown) {
  return (isFiniteNumber(value) && value > 0 ? '+' : '') + formatFraction(value, 2)
}

function ThesisContent({ ticker, analysis, reset }: { ticker: string; analysis: AnalyzeResponse; reset: () => void }) {
  const { stats, waterfall, judge } = analysis
  const claims = asArray<Claim>(analysis.claims)
  const steps = asArray<WaterfallStep>(waterfall?.steps)
  const metrics = [
    ['Last close', formatRupees(stats?.last_close)],
    ['1M', signed(stats?.ret_1m)], ['3M', signed(stats?.ret_3m)], ['12M', signed(stats?.ret_12m)],
    ['Volatility (ann.)', formatFraction(stats?.vol_ann, 2)],
    ['Max drawdown 12M', formatFraction(stats?.max_drawdown_12m, 2)],
    ['Worst 4W', formatFraction(stats?.worst_4w_drop, 2)],
    ['Rel. strength 3M', signed(stats?.rel_strength_3m)],
  ]
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3 border-b py-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">{ticker}</h2>
          <p className="text-xs text-muted-foreground">{asText(analysis.sector)}</p>
        </div>
        <dl className="grid flex-auto grid-cols-4 gap-x-1 gap-y-2 text-[11px] min-[370px]:text-xs sm:gap-x-5 lg:flex lg:justify-between">
          {metrics.map(([name, value], i) => (
            <div key={name}>
              <dt className="text-muted-foreground">
                <span className="sm:hidden" title={name}>{['Last close', '1M', '3M', '12M', 'Vol. ann.', 'DD 12M', 'Worst 4W', 'RS 3M'][i]}</span>
                <span className="hidden sm:inline">{name}</span>
              </dt>
              <dd className="mt-1 font-mono sm:text-sm">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-1 pt-5">
        <h3 className="text-lg font-medium tracking-tight">Probability of beating the benchmark</h3>
        <p className="text-xs text-muted-foreground">
          {isFiniteNumber(waterfall?.horizon_days) && `${waterfall.horizon_days}-day horizon`}
          {asText(stats?.as_of) && ` · As of ${stats?.as_of}`}
        </p>
      </div>
      {analysis.scenario && (
        <p className="mt-2 text-xs text-muted-foreground">
          Claim test · {formatFraction(analysis.scenario.before)} → {formatFraction(waterfall?.final_prob)}
          <button className="ml-3 cursor-pointer underline" onClick={reset}>Restore baseline</button>
        </p>
      )}
      <ProbabilityWaterfall steps={steps} base={waterfall?.base_rate} final={waterfall?.final_prob} judgeReason={judge?.reason} />
      <DebatePanel bull={asArray(analysis.bull)} bear={asArray(analysis.bear)} risk={asArray(analysis.risk)}
        judge={judge} claims={claims} />
      <EvidenceList claims={claims} documents={asArray(analysis.documents)} movingDocIds={getMovingDocIds(steps)}
        heldOut={asArray(analysis.held_out)} rejectedClaims={asArray(analysis.rejected_claims)} macro={asArray(analysis.macro)} />
      <p className="my-3 text-xs text-muted-foreground">{asText(analysis.disclaimer) || 'Educational research only. Not investment advice. Paper trading only.'}</p>
      <RawDataDisclosure label="Analysis data" data={analysis} />
    </>
  )
}
