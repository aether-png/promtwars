from pydantic import BaseModel, Field


class Document(BaseModel):
    doc_id: str
    type: str
    date: str
    company_code: str
    source: str
    text: str


class Claim(BaseModel):
    text: str
    doc_id: str
    quote: str


class PriceStats(BaseModel):
    ticker: str
    as_of: str
    last_close: float
    ret_1m: float
    ret_3m: float
    ret_12m: float
    vol_ann: float
    max_drawdown_12m: float
    rel_strength_3m: float
    worst_4w_drop: float


class WaterfallStep(BaseModel):
    label: str
    delta_pts: float
    prob_after: float
    reason: str
    doc_ids: list[str]


class ForecastWaterfall(BaseModel):
    ticker: str
    horizon_days: int = 28
    base_rate: float = Field(ge=0.0, le=1.0)
    steps: list[WaterfallStep]
    final_prob: float = Field(ge=0.35, le=0.65)


class ShockResult(BaseModel):
    name: str
    attack_type: str
    passed: bool
    expected: str
    observed: str
    tokens_used: int = 0
