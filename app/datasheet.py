import math
import statistics

import app.adapter as adapter
from app.schemas import Claim, Document, PriceStats

MIN_JOINED_ROWS = 70
TRADING_DAYS_1M = 21
TRADING_DAYS_3M = 63
TRADING_DAYS_4W = 20
TRADING_DAYS_YEAR = 252


def build_datasheet(ticker: str) -> tuple[PriceStats, Document]:
    """Compute PriceStats and a plain-text citeable Document from joined prices."""
    stock_prices = adapter.get_prices(ticker)
    bench_prices = adapter.get_prices(adapter.BENCHMARK)

    bench_by_date = {p.date: p.close for p in bench_prices}
    joined = [
        (p.date, p.close, bench_by_date[p.date])
        for p in stock_prices
        if p.date in bench_by_date
    ]
    joined.sort(key=lambda row: row[0])

    if len(joined) < MIN_JOINED_ROWS:
        raise ValueError(
            f"Need at least {MIN_JOINED_ROWS} joined price rows for {ticker}, got {len(joined)}"
        )

    dates = [row[0] for row in joined]
    closes = [row[1] for row in joined]
    bench_closes = [row[2] for row in joined]

    as_of = dates[-1]
    last_close = round(closes[-1], 4)

    ret_1m = round((closes[-1] / closes[-1 - TRADING_DAYS_1M]) - 1.0, 4)
    ret_3m_raw = (closes[-1] / closes[-1 - TRADING_DAYS_3M]) - 1.0
    ret_3m = round(ret_3m_raw, 4)
    ret_12m = round((closes[-1] / closes[0]) - 1.0, 4)

    bench_ret_3m_raw = (bench_closes[-1] / bench_closes[-1 - TRADING_DAYS_3M]) - 1.0
    rel_strength_3m = round(ret_3m_raw - bench_ret_3m_raw, 4)

    daily_rets = [(closes[i] / closes[i - 1]) - 1.0 for i in range(1, len(closes))]
    vol_ann = round(statistics.stdev(daily_rets) * math.sqrt(TRADING_DAYS_YEAR), 4)

    peak = closes[0]
    max_dd = 0.0
    for close in closes:
        if close > peak:
            peak = close
        dd = (close / peak) - 1.0
        if dd < max_dd:
            max_dd = dd
    max_drawdown_12m = round(max_dd, 4)

    worst_4w = min(
        (closes[i] / closes[i - TRADING_DAYS_4W]) - 1.0
        for i in range(TRADING_DAYS_4W, len(closes))
    )
    worst_4w_drop = round(worst_4w, 4)

    stats = PriceStats(
        ticker=ticker,
        as_of=as_of,
        last_close=last_close,
        ret_1m=ret_1m,
        ret_3m=ret_3m,
        ret_12m=ret_12m,
        vol_ann=vol_ann,
        max_drawdown_12m=max_drawdown_12m,
        rel_strength_3m=rel_strength_3m,
        worst_4w_drop=worst_4w_drop,
    )

    lines = [
        f"{ticker} as of {as_of} last close: {last_close:.2f}.",
        f"{ticker} 1-month return: {ret_1m * 100:.2f}%.",
        f"{ticker} 3-month return: {ret_3m * 100:.2f}%.",
        f"{ticker} 12-month return: {ret_12m * 100:.2f}%.",
        f"{ticker} annualised volatility: {vol_ann * 100:.2f}%.",
        f"{ticker} 12-month max drawdown: {max_drawdown_12m * 100:.2f}%.",
        f"{ticker} 3-month relative strength vs {adapter.BENCHMARK}: {rel_strength_3m * 100:.2f}%.",
        f"{ticker} worst 4-week drop: {worst_4w_drop * 100:.2f}%.",
    ]

    doc = Document(
        doc_id=f"datasheet:{ticker}",
        type="datasheet",
        date=as_of,
        company_code=ticker,
        source="Computed from Yahoo Finance prices",
        text="\n".join(lines),
    )

    return stats, doc


def datasheet_claims(doc: Document) -> list[Claim]:
    """Build one Claim per non-empty line of a datasheet Document without an LLM."""
    claims: list[Claim] = []
    for raw_line in doc.text.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        claims.append(Claim(text=line, doc_id=doc.doc_id, quote=line))
    return claims
