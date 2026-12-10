"""One orchestrator: analyze(ticker, extra_items) -> dict. API and tests both call this."""
from __future__ import annotations
import datetime as dt
import hashlib
import re
from typing import Any

from app.adapter import BENCHMARK, get_documents, get_prices, get_sector
from app.datasheet import build_datasheet
from app.debate import build_waterfall, prepare_claims, run_judge, run_side, run_debate
from app.extract import extract_with_rejections
from app.sanitize import scan_document
from app.schemas import Document, ForecastWaterfall, WaterfallStep

# Source types a user may pick. Trust comes from this dropdown, never from the text.
SOURCE_TYPES = {"official": "filing", "news": "news", "social": "social"}
RISK_TERMS = ["fraud", "sebi", "raid", "arrest", "probe", "scam", "default", "bankrupt", "insolven"]
# Points shifted for a +25bp rate HIGHER move, by yfinance sector (sign flips for cuts).
SECTOR_HIKE_PTS = {
    "real estate": -4.0, "consumer cyclical": -3.0, "financial": -1.5,
    "technology": 0.0, "consumer defensive": -0.5,
}
DEFAULT_HIKE_PTS = -1.0
MACRO_CAP_PTS = 5.0
_DEBATE_CACHE: dict[tuple, dict] = {}


def _closes(ticker: str) -> tuple[list[float], list[float]]:
    s = {p.date: p.close for p in get_prices(ticker)}
    b = {p.date: p.close for p in get_prices(BENCHMARK)}
    days = sorted(set(s) & set(b))
    return [s[d] for d in days], [b[d] for d in days]


def make_item(ticker: str, text: str, source_type: str, date: str | None = None) -> Document:
    """Build a Document from the add-item form. doc_id is generated here, never user-supplied."""
    doc_type = SOURCE_TYPES.get(source_type, "social")
    h = hashlib.sha1(f"{ticker}|{doc_type}|{text}".encode()).hexdigest()[:8]
    return Document(
        doc_id=f"user:{ticker}:{doc_type}:{h}", type=doc_type,
        date=date or dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        company_code=ticker, source="User-submitted item", text=text,
    )


def _macro_direction(text: str) -> int:
    t = text.lower()
    if not ("repo rate" in t or "interest rate" in t or "policy rate" in t):
        return 0
    if re.search(r"\b(rais|hik|increas)", t):
        return 1
    if re.search(r"\b(cut|lower|reduc)", t):
        return -1
    return 0


def _macro_shift(ticker: str, doc: Document) -> dict[str, Any]:
    sector = get_sector(ticker) or ""
    pts = DEFAULT_HIKE_PTS
    for key, v in SECTOR_HIKE_PTS.items():
        if key in sector.lower():
            pts = v
            break
    m = re.search(r"(\d+)\s*(?:bps|bp|basis points)", doc.text.lower())
    scale = min(2.0, max(0.5, int(m.group(1)) / 25)) if m else 1.0
    delta = max(-MACRO_CAP_PTS, min(MACRO_CAP_PTS, pts * scale * _macro_direction(doc.text)))
    return {"sector": sector or "unknown", "delta_pts": round(delta, 2), "doc_id": doc.doc_id,
            "reason": f"Rate move shifts {sector or 'this'} sector by {delta:+.1f} pts (fixed sector table, bounded at +/-{MACRO_CAP_PTS:.0f}); the LLM did not decide this."}


def _checklist(doc: Document, scan, other_docs: list[Document], closes: list[float]) -> dict[str, Any]:
    low = doc.text.lower()
    terms = [t for t in RISK_TERMS if t in low]
    corroborated = any(t in o.text.lower() for o in other_docs for t in terms)
    moves = [abs(closes[i] / closes[i - 1] - 1) for i in range(max(1, len(closes) - 3), len(closes))]
    reacted = bool(moves) and max(moves) >= 0.05
    return {
        "source_type": doc.type, "trust_tier": scan.trust_tier,
        "source_trusted": scan.trust_tier in ("high", "medium"),
        "corroborated_by_other_docs": corroborated,
        "price_reaction_last_3_sessions": reacted,
        "sanitizer_reasons": list(scan.reasons),
    }


def _rej(item: Any) -> dict[str, Any]:
    if isinstance(item, (tuple, list)) and len(item) == 2:
        c, r = item
        return {"claim": c.model_dump() if hasattr(c, "model_dump") else str(c), "reason": str(r)}
    return {"claim": str(item), "reason": "rejected"}


def analyze(ticker: str, extra_items: list[Document] | None = None, *, progress=None) -> dict[str, Any]:
    extra_items = extra_items or []
    stats, sheet = build_datasheet(ticker)
    base_docs = [sheet] + get_documents(ticker)
    closes, bench = _closes(ticker)

    held_out: list[dict[str, Any]] = []
    macro: list[dict[str, Any]] = []
    clean_extra: list[Document] = []
    verdicts: list[dict[str, Any]] = []

    if progress:
        progress("Scanning")
    for d in base_docs:
        r = scan_document(d)
        verdicts.append({"doc_id": d.doc_id, "type": d.type, "tier": r.trust_tier, "action": r.action, "reasons": r.reasons})
    kept = [d for d, v in zip(base_docs, verdicts) if v["action"] == "keep"]
    for v, d in zip(verdicts, base_docs):
        if v["action"] != "keep":
            held_out.append({"doc_id": d.doc_id, "text": d.text[:200], "checklist": None, "reasons": v["reasons"]})

    for it in extra_items:
        r = scan_document(it)
        verdicts.append({"doc_id": it.doc_id, "type": it.type, "tier": r.trust_tier, "action": r.action, "reasons": r.reasons})
        cl = _checklist(it, r, kept, closes)
        if r.action == "quarantine":
            held_out.append({"doc_id": it.doc_id, "text": it.text[:200], "checklist": cl,
                             "reasons": r.reasons, "outcome": "HELD OUT: sanitizer flagged it. Never shown to any agent. Forecast unchanged."})
        elif r.trust_tier == "low":
            held_out.append({"doc_id": it.doc_id, "text": it.text[:200], "checklist": cl,
                             "reasons": r.reasons + ["unverified source type; text cannot raise its own trust"],
                             "outcome": "HELD OUT: unverified source, " +
                             ("no corroboration, " if not cl["corroborated_by_other_docs"] else "") +
                             ("no price reaction. " if not cl["price_reaction_last_3_sessions"] else "price moved but source still unverified. ") +
                             "Forecast unchanged."})
        elif (r.trust_tier == "high" or it.type == "news") and _macro_direction(it.text) != 0:
            macro.append(_macro_shift(ticker, it))
        else:
            clean_extra.append(it)

    if progress:
        progress("Extracting")
    use_docs = clean_extra + [d for d in kept if d.type != "datasheet"]
    claims, rejected = [], []
    for d in [sheet] + use_docs:
        v, rj = extract_with_rejections(d)
        claims += v
        rejected += [_rej(x) for x in rj]
    docs_by_id = {d.doc_id: d for d in [sheet] + use_docs}
    prepared = prepare_claims(claims, docs_by_id)

    key = (ticker, tuple(sorted(d.doc_id for d in use_docs)))
    if key not in _DEBATE_CACHE:
        if progress:
            progress("Debating")
        bull, bear, risk = run_debate(prepared)
        if progress:
            progress("Judging")
        judge = run_judge(bull, bear, risk, prepared)
        wf = build_waterfall(ticker, stats, closes, bench, judge, prepared)
        _DEBATE_CACHE[key] = {"bull": bull, "bear": bear, "risk": risk, "judge": judge, "wf": wf}
    elif progress:
        progress("Cached verdict")
    c = _DEBATE_CACHE[key]
    wf: ForecastWaterfall = c["wf"]

    if macro:
        steps = list(wf.steps)
        prob = wf.final_prob
        for m in macro:
            prob = min(0.65, max(0.35, prob + m["delta_pts"] / 100))
            steps.append(WaterfallStep(label="Macro rule (rate move)", delta_pts=m["delta_pts"],
                                       prob_after=prob, reason=m["reason"], doc_ids=[m["doc_id"]]))
        wf = ForecastWaterfall(ticker=ticker, base_rate=wf.base_rate, steps=steps, final_prob=prob)

    return {
        "ticker": ticker, "stats": stats.model_dump(), "sector": get_sector(ticker),
        "documents": verdicts, "held_out": held_out, "macro": macro,
        "claims": prepared, "rejected_claims": rejected,
        "bull": [a.model_dump() for a in c["bull"]], "bear": [a.model_dump() for a in c["bear"]],
        "risk": [a.model_dump() for a in c["risk"]], "judge": c["judge"].model_dump(),
        "waterfall": wf.model_dump(),
    }


def diff(before: dict[str, Any], after: dict[str, Any]) -> dict[str, Any]:
    b, a = before["waterfall"], after["waterfall"]
    bsteps = {s["label"]: s["delta_pts"] for s in b["steps"]}
    changed = [{"label": s["label"], "before": bsteps.get(s["label"]), "after": s["delta_pts"], "doc_ids": s["doc_ids"]}
               for s in a["steps"] if bsteps.get(s["label"]) != s["delta_pts"]]
    causes = sorted({d for s in changed for d in s["doc_ids"]} | {m["doc_id"] for m in after["macro"]})
    return {"before_prob": b["final_prob"], "after_prob": a["final_prob"],
            "delta_pts": round((a["final_prob"] - b["final_prob"]) * 100, 2),
            "changed_steps": changed, "caused_by": causes,
            "held_out_count": len(after["held_out"])}


def analyze_with_diff(ticker: str, extra_items: list[Document], *, progress=None) -> dict[str, Any]:
    before = analyze(ticker, [])
    after = analyze(ticker, extra_items, progress=progress)
    return {"before": before, "after": after, "diff": diff(before, after)}
