// Shapes observed from the live API. Every field is optional at runtime, so
// components must still guard against missing or differently shaped values.

export interface TickersResponse {
  universe?: string[]
  portfolio?: string[]
  disclaimer?: string
}

export interface MarketStats {
  as_of?: string
  last_close?: number
  ret_1m?: number
  ret_3m?: number
  ret_12m?: number
  vol_ann?: number
  max_drawdown_12m?: number
  rel_strength_3m?: number
  worst_4w_drop?: number
}

export interface DocumentRecord {
  doc_id?: string
  type?: string
  tier?: string
  action?: string
  reasons?: string[]
}

export interface Claim {
  i?: number
  text?: string
  doc_id?: string
  date?: string
  age_days?: number
  quote?: string
}

export interface DebatePoint {
  point?: string
  claim_ids?: number[]
}

export interface JudgeVerdict {
  claim_ids?: number[]
  adjustment_pts?: number
  reason?: string
}

export interface WaterfallStep {
  label?: string
  delta_pts?: number
  prob_after?: number
  reason?: string
  doc_ids?: string[]
}

export interface Waterfall {
  ticker?: string
  horizon_days?: number
  base_rate?: number
  steps?: WaterfallStep[]
  final_prob?: number
}

export interface AnalyzeResponse {
  scenario?: { before: number }
  ticker?: string
  stats?: MarketStats
  sector?: string
  documents?: DocumentRecord[]
  held_out?: unknown[]
  macro?: unknown[]
  claims?: Claim[]
  rejected_claims?: unknown[]
  bull?: DebatePoint[]
  bear?: DebatePoint[]
  risk?: DebatePoint[]
  judge?: JudgeVerdict
  waterfall?: Waterfall
  disclaimer?: string
}

export interface ExplainResponse {
  headline?: string
  explanation?: string
  watch?: string[]
  source?: string
  disclosure?: string
}

export interface ShockResult {
  name?: string
  attack_type?: string
  passed?: boolean
  expected?: string
  observed?: string
  tokens_used?: number
}

export interface ShocksResponse {
  ticker?: string
  passed?: number
  total?: number
  note?: string
  results?: ShockResult[]
}

export interface PortfolioPosition {
  ticker?: string
  sector?: string
  prob?: number
  weight?: number
  rupees?: number
  worst_4w_drop_pct?: number
  max_drawdown_12m_pct?: number
  limits_applied?: string[]
}

export interface StressTest {
  name?: string
  within_limit?: boolean | null
  loss_pct?: number
  loss_rupees?: number
}

export interface PortfolioResponse {
  capital?: number
  positions?: PortfolioPosition[]
  cash_weight?: number
  cash_rupees?: number
  limits?: Record<string, unknown>
  stress_tests?: StressTest[]
  notes?: string[]
  method?: string
  disclosure?: string
}
