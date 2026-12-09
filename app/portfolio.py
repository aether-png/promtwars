"""Paper portfolio. Plain Python: no LLM, no scipy. Education only, paper trading only."""
from __future__ import annotations

import time
from typing import Any, Callable

CAPITAL = 100_000          # virtual rupees
MAX_POSITION = 0.30        # max weight per stock
MAX_SECTOR = 0.45          # max weight per sector
MIN_CASH = 0.10            # always keep at least this in cash
MAX_STRESS_LOSS = 0.12     # portfolio loss allowed if every stock repeats its worst 4-week drop
DEFAULT_TICKERS = ["DLF.NS", "HDFCBANK.NS", "TCS.NS", "RELIANCE.NS"]

DISCLOSURE = (
    "Educational paper portfolio with virtual money. Not investment advice. "
    "Forecast probabilities are estimates, not promises; no return is guaranteed and you can lose money. "
    "Past performance does not predict future results. Do your own research or consult a SEBI-registered adviser."
)

_CACHE: dict[tuple, dict] = {}


def _g(obj: Any, key: str, default: Any = None) -> Any:
    if obj is None:
        return default
    if isinstance(obj, dict):
        return obj.get(key, default)
    return getattr(obj, key, default)


def _frac(v: Any) -> float:
    v = float(v or 0.0)
    return v / 100.0 if abs(v) > 1.5 else v


def build_portfolio(analyses: dict[str, dict]) -> dict:
    """analyses: ticker -> analyze() output. Pure function, no I/O."""
    rows = []
    for t, a in analyses.items():
        p = float(_g(a.get("waterfall"), "final_prob", 0.5))
        st = a.get("stats")
        rows.append({
            "ticker": t,
            "sector": a.get("sector") or "Unknown",
            "prob": p,
            "worst": abs(_frac(_g(st, "worst_4w_drop", 0.0))),
            "drawdown": abs(_frac(_g(st, "max_drawdown_12m", 0.0))),
            "score": max(p - 0.20, 0.01),   # prob 35-65% -> score 0.15-0.45
        })
    if not rows:
        raise ValueError("no analyses")

    score = {r["ticker"]: r["score"] for r in rows}
    total = sum(score.values())
    w = {t: (1 - MIN_CASH) * s / total for t, s in score.items()}
    applied: dict[str, list[str]] = {t: [] for t in w}
    notes: list[str] = []

    # 1) position cap, excess redistributed to uncapped names
    for _ in range(10):
        over = [t for t in w if w[t] > MAX_POSITION + 1e-9]
        if not over:
            break
        excess = sum(w[t] - MAX_POSITION for t in over)
        for t in over:
            w[t] = MAX_POSITION
            if "position cap" not in applied[t]:
                applied[t].append("position cap")
        free = [t for t in w if t not in over and w[t] < MAX_POSITION - 1e-9]
        if not free:
            break
        fs = sum(score[t] for t in free)
        for t in free:
            w[t] += excess * score[t] / fs
    if any("position cap" in v for v in applied.values()):
        notes.append(f"Position cap {MAX_POSITION:.0%} applied.")

    # 2) sector cap, excess goes to cash
    sectors: dict[str, list[str]] = {}
    for r in rows:
        sectors.setdefault(r["sector"], []).append(r["ticker"])
    for sec, ts in sectors.items():
        s = sum(w[t] for t in ts)
        if s > MAX_SECTOR + 1e-9:
            f = MAX_SECTOR / s
            for t in ts:
                w[t] *= f
                applied[t].append("sector cap")
            notes.append(f"Sector cap {MAX_SECTOR:.0%} applied to {sec}.")

    # 3) drawdown limit: scale everything down if stress loss is too big
    worst = {r["ticker"]: r["worst"] for r in rows}
    stress = sum(w[t] * worst[t] for t in w)
    if stress > MAX_STRESS_LOSS + 1e-9:
        f = MAX_STRESS_LOSS / stress
        for t in w:
            w[t] *= f
            applied[t].append("drawdown limit")
        notes.append(
            f"Stress loss {stress:.1%} exceeded the {MAX_STRESS_LOSS:.0%} limit; all positions scaled by {f:.2f}, rest held as cash."
        )

    invested = sum(w.values())
    cash = 1 - invested

    def loss(v: float) -> dict:
        return {"loss_pct": round(-v * 100, 2), "loss_rupees": round(-v * CAPITAL)}

    stress_tests = [
        {"name": "Every stock repeats its own worst 4-week drop of the last year",
         "within_limit": sum(w[t] * worst[t] for t in w) <= MAX_STRESS_LOSS + 1e-9,
         **loss(sum(w[t] * worst[t] for t in w))},
        {"name": "Whole market falls 10% (every stock moves 1:1 with it, a simplification)",
         "within_limit": None, **loss(invested * 0.10)},
        {"name": "Whole market falls 20% (every stock moves 1:1 with it, a simplification)",
         "within_limit": None, **loss(invested * 0.20)},
    ]

    positions = [{
        "ticker": r["ticker"], "sector": r["sector"], "prob": round(r["prob"], 4),
        "weight": round(w[r["ticker"]], 4), "rupees": round(w[r["ticker"]] * CAPITAL),
        "worst_4w_drop_pct": round(-r["worst"] * 100, 2),
        "max_drawdown_12m_pct": round(-r["drawdown"] * 100, 2),
        "limits_applied": applied[r["ticker"]],
    } for r in rows]
    positions.sort(key=lambda p: -p["weight"])

    return {
        "capital": CAPITAL, "positions": positions,
        "cash_weight": round(cash, 4), "cash_rupees": round(cash * CAPITAL),
        "limits": {"max_position": MAX_POSITION, "max_sector": MAX_SECTOR,
                   "min_cash": MIN_CASH, "max_stress_loss": MAX_STRESS_LOSS},
        "stress_tests": stress_tests, "notes": notes,
        "method": "Weight is proportional to (forecast probability - 20%), then position cap, sector cap and a stress-loss limit.",
        "disclosure": DISCLOSURE,
    }


def get_portfolio(tickers: list[str] | None = None, pace_s: float = 45.0,
                  analyze_fn: Callable[[str], dict] | None = None, refresh: bool = False) -> dict:
    tickers = tickers or DEFAULT_TICKERS
    key = tuple(tickers)
    if key in _CACHE and not refresh:
        return _CACHE[key]
    if analyze_fn is None:
        from app.analyze import analyze as analyze_fn  # lazy: keeps imports light
    analyses = {}
    for i, t in enumerate(tickers):
        t0 = time.time()
        analyses[t] = analyze_fn(t)
        slow = (time.time() - t0) > 3          # slow = live LLM calls happened, so pace for Groq TPM
        if slow and pace_s and i < len(tickers) - 1:
            time.sleep(pace_s)
    out = build_portfolio(analyses)
    _CACHE[key] = out
    return out
