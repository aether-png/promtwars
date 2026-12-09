'use client'

import useSWR from 'swr'
import { analyzeKey } from '@/lib/api'
import type { AnalyzeResponse, Claim, DocumentRecord, WaterfallStep } from '@/lib/api-types'
import { getMovingDocIds } from '@/lib/analysis'
import { asArray, asText, formatFraction, formatRupees, isFiniteNumber } from '@/lib/format'
import { useSlowRequest } from '@/lib/use-slow-request'
import { AnimatedPercent } from './animated-percent'
import { DebatePanel } from './debate-panel'
import { EvidenceList } from './evidence-list'
import { ProbabilityWaterfall } from './probability-waterfall'
import { RawDataDisclosure } from './raw-data-disclosure'
import { ErrorState, LoadingState } from './request-states'
import { ResearchSection } from './research-section'

export function ThesisPanel({ ticker }: { ticker: string }) {
  const { data, error, isLoading, mutate } = useSWR<AnalyzeResponse>(analyzeKey(ticker))
  const isSlow = useSlowRequest(isLoading)

  return (
    <ResearchSection
      id="thesis"
      title="Thesis and evidence"
      description={`How the estimate for ${ticker} is built, step by step, and the sourced claims behind each step.`}
    >
      {isLoading && <LoadingState label={`Loading analysis for ${ticker}…`} isSlow={isSlow} />}
      {error && !isLoading && <ErrorState error={error} onRetry={() => void mutate()} />}
      {data && <ThesisContent analysis={data} />}
    </ResearchSection>
  )
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-mono text-base tabular-nums">{value}</dd>
    </div>
  )
}

function ThesisContent({ analysis }: { analysis: AnalyzeResponse }) {
  const waterfall = analysis.waterfall
  const steps = asArray<WaterfallStep>(waterfall?.steps)
  const claims = asArray<Claim>(analysis.claims)
  const documents = asArray<DocumentRecord>(analysis.documents)
  const movingDocIds = getMovingDocIds(steps)
  const stats = analysis.stats
  const finalProb = waterfall?.final_prob
  const horizon = waterfall?.horizon_days
  const sector = asText(analysis.sector)
  const judgeAdjustment = analysis.judge?.adjustment_pts

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="space-y-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Estimated chance of beating the benchmark
            </p>
            <p className="mt-1 font-mono text-5xl font-semibold tabular-nums">
              {isFiniteNumber(finalProb) ? <AnimatedPercent value={finalProb} /> : '—'}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {isFiniteNumber(horizon) ? `Horizon: ${horizon} days.` : 'Forecast horizon not returned.'}{' '}
              Base rate: {formatFraction(waterfall?.base_rate)}.
              {sector && ` Sector: ${sector}.`}
            </p>
          </div>

          {stats ? (
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <StatTile label="Last close" value={formatRupees(stats.last_close)} />
              <StatTile label="1-month return" value={formatFraction(stats.ret_1m)} />
              <StatTile label="3-month return" value={formatFraction(stats.ret_3m)} />
              <StatTile label="12-month return" value={formatFraction(stats.ret_12m)} />
              <StatTile label="Volatility (ann.)" value={formatFraction(stats.vol_ann)} />
              <StatTile label="12-month max drawdown" value={formatFraction(stats.max_drawdown_12m)} />
              <StatTile label="Worst 4-week drop" value={formatFraction(stats.worst_4w_drop)} />
              <StatTile label="3-month rel. strength" value={formatFraction(stats.rel_strength_3m)} />
              <StatTile label="Data as of" value={asText(stats.as_of) ?? '—'} />
            </dl>
          ) : (
            <p className="text-sm text-muted-foreground">No market statistics were returned.</p>
          )}
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-medium">How the estimate moved</h3>
          <ProbabilityWaterfall steps={steps} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div className="space-y-3">
          <h3 className="text-sm font-medium">
            Debate and verdict
            {judgeAdjustment !== undefined && (
              <span className="sr-only"> (judge adjustment returned)</span>
            )}
          </h3>
          <DebatePanel
            bull={asArray(analysis.bull)}
            bear={asArray(analysis.bear)}
            risk={asArray(analysis.risk)}
            judge={analysis.judge}
          />
        </div>
        <div className="space-y-3">
          <h3 className="text-sm font-medium">Evidence</h3>
          <EvidenceList
            claims={claims}
            documents={documents}
            movingDocIds={movingDocIds}
            heldOut={asArray(analysis.held_out)}
            rejectedClaims={asArray(analysis.rejected_claims)}
            macro={asArray(analysis.macro)}
          />
        </div>
      </div>

      {isFiniteNumber(finalProb) && claims.length === 0 && (
        <p className="text-sm text-muted-foreground">The estimate is shown without any returned claims.</p>
      )}

      {asText(analysis.disclaimer) && (
        <p className="text-xs text-muted-foreground">{analysis.disclaimer}</p>
      )}

      <RawDataDisclosure label="Debug data: analysis response" data={analysis} />
    </div>
  )
}
