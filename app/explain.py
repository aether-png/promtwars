"""Plain-language explainer for a first-time investor. Numbers come from code; the LLM only words the reasons."""
from __future__ import annotations

import re
from typing import Any

from pydantic import BaseModel, Field

from app.llm import call_llm_json

DISCLOSURE = ("Educational only. Not investment advice. Paper trading only. This is an estimate, not a promise: "
              "you can lose money, and past performance does not predict the future.")

_BANNED = re.compile(r"\b(buy|sell|guarantee[ds]?|risk[- ]free|sure thing|will (rise|fall|crash|soar)|can't lose)\b", re.I)


class ExplainOut(BaseModel):
    summary: str = Field(min_length=20, max_length=900)
    watch: list[str] = Field(default_factory=list, max_length=3)


def _g(o: Any, k: str, d: Any = None) -> Any:
    if o is None:
        return d
    return o.get(k, d) if isinstance(o, dict) else getattr(o, k, d)


def _facts(a: dict) -> dict:
    wf = a.get("waterfall")
    steps = [{"label": _g(s, "label"), "delta_pts": _g(s, "delta_pts"), "reason": _g(s, "reason")}
             for s in (_g(wf, "steps", []) or [])]
    claims = [str(_g(c, "text", "")) for c in (a.get("claims") or [])][:6]
    held = a.get("held_out") or []
    return {
        "ticker": a.get("ticker"), "sector": a.get("sector"),
        "final_pct": round(float(_g(wf, "final_prob", 0.5)) * 100, 1),
        "base_pct": round(float(_g(wf, "base_rate", 0.5)) * 100, 1),
        "steps": steps, "claims": claims, "held_count": len(held),
    }


def _headline(f: dict) -> str:
    return (f"Estimated chance that {f['ticker']} beats the Nifty 50 over the next 4 weeks: {f['final_pct']}%. "
            f"It starts from {f['base_pct']}% (how often this stock beat the index in the past) and is adjusted by the steps below.")


def _template(f: dict) -> str:
    parts = []
    for s in f["steps"]:
        d = s.get("delta_pts")
        if d:
            parts.append(f"{s['label']}: {d:+.1f} points ({s.get('reason') or 'see evidence'})")
    body = "; ".join(parts) if parts else "no adjustments were needed"
    held = f" {f['held_count']} submitted item(s) were held out because they could not be verified." if f["held_count"] else ""
    return f"Adjustments: {body}.{held}"


def _numbers(text: str) -> set[str]:
    return set(re.findall(r"\d+(?:\.\d+)?", text))


def _allowed_numbers(f: dict) -> set[str]:
    blob = " ".join([str(f["final_pct"]), str(f["base_pct"]), "4", "28", "50"]
                    + [str(s.get("reason") or "") + " " + str(s.get("delta_pts")) + " " + str(abs(s.get("delta_pts") or 0)) for s in f["steps"]]
                    + f["claims"])
    nums = _numbers(blob)
    nums |= {n.rstrip("0").rstrip(".") for n in nums if "." in n}
    return nums


def _prompt(f: dict) -> str:
    lines = [f"- {s['label']}: {s.get('delta_pts')} points. {s.get('reason')}" for s in f["steps"]]
    return (
        "You explain a stock forecast to a first-time Indian retail investor in simple, calm English. "
        "Use ONLY the facts below. Do not add any number that is not in the facts. Never say buy, sell or guarantee. "
        "Never promise returns. Do not give advice. Max 110 words for summary. 'watch' = up to 3 short things to keep an eye on.\n"
        f"Stock: {f['ticker']} ({f['sector']}). Final estimate: {f['final_pct']}% (starts at {f['base_pct']}%).\n"
        "Steps:\n" + "\n".join(lines) + "\nVerified facts:\n" + "\n".join(f"- {c}" for c in f["claims"]) +
        "\nReturn ONLY JSON like {\"summary\": \"...\", \"watch\": [\"...\"]}."
    )


def explain(a: dict) -> dict:
    f = _facts(a)
    source, text, watch = "template", _template(f), []
    try:
        out = call_llm_json(_prompt(f), ExplainOut)
        ok = (not _BANNED.search(out.summary)
              and _numbers(out.summary) <= _allowed_numbers(f)
              and not any(_BANNED.search(w) for w in out.watch))
        if ok:
            source, text, watch = "llm", out.summary.strip(), [w.strip() for w in out.watch]
    except Exception:
        pass
    return {"headline": _headline(f), "explanation": text, "watch": watch,
            "source": source, "disclosure": DISCLOSURE}
