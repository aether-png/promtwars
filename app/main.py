"""FastAPI app. Heavy modules are imported lazily so /health stays light."""
from __future__ import annotations

import threading
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.encoders import jsonable_encoder
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

app = FastAPI(title="Signal in the Noise", description="Educational research desk. Not investment advice.")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
STATIC = Path(__file__).resolve().parent.parent / "static"
_LOCK = threading.Lock()   # one LLM-capable job at a time (Groq free-tier limits)

DISCLAIMER = "Educational only. Not investment advice. Paper trading only. No returns are promised."


class ItemIn(BaseModel):
    ticker: str
    text: str = Field(min_length=3, max_length=4000)
    source_type: Literal["official", "news", "social"]
    date: str | None = None


def _norm(t: str) -> str:
    t = t.strip().upper()
    return t if t.endswith(".NS") else t + ".NS"


def _check(t: str) -> str:
    from app.adapter import UNIVERSE
    t = _norm(t)
    if t not in UNIVERSE:
        raise HTTPException(404, f"Unknown ticker {t}. Try /api/tickers")
    return t


def _fail(e: Exception) -> HTTPException:
    return HTTPException(503, f"{type(e).__name__}: {str(e)[:300]}")


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/")
def root():
    index = STATIC / "index.html"
    return FileResponse(index) if index.exists() else {"status": "ok"}


@app.get("/api/tickers")
def tickers():
    from app.adapter import UNIVERSE
    from app.portfolio import DEFAULT_TICKERS
    return {"universe": list(UNIVERSE), "portfolio": DEFAULT_TICKERS, "disclaimer": DISCLAIMER}


@app.get("/api/analyze/{ticker}")
def analyze_ticker(ticker: str):
    t = _check(ticker)
    try:
        from app.analyze import analyze
        with _LOCK:
            return jsonable_encoder({**analyze(t), "disclaimer": DISCLAIMER})
    except HTTPException:
        raise
    except Exception as e:
        raise _fail(e)


@app.post("/api/analyze")
def analyze_with_item(body: ItemIn):
    t = _check(body.ticker)
    try:
        from app.analyze import analyze_with_diff, make_item
        item = make_item(t, body.text, body.source_type, body.date) if body.date else make_item(t, body.text, body.source_type)
        with _LOCK:
            res = analyze_with_diff(t, [item])
        return jsonable_encoder({"item": {"doc_id": item.doc_id, "source_type": body.source_type},
                                 **res, "disclaimer": DISCLAIMER})
    except HTTPException:
        raise
    except Exception as e:
        raise _fail(e)


@app.get("/api/portfolio")
def portfolio(refresh: bool = False):
    try:
        from app.portfolio import get_portfolio
        with _LOCK:
            return jsonable_encoder(get_portfolio(refresh=refresh))
    except Exception as e:
        raise _fail(e)


@app.get("/api/shocks")
def shocks(ticker: str = "DLF.NS", refresh: bool = False):
    t = _check(ticker)
    try:
        from app.shocksuite import run_suite
        with _LOCK:
            return jsonable_encoder(run_suite(t, refresh=refresh))
    except Exception as e:
        raise _fail(e)


if STATIC.exists():
    app.mount("/static", StaticFiles(directory=str(STATIC)), name="static")

@app.get("/api/explain/{ticker}")
def explain_ticker(ticker: str):
    t = _check(ticker)
    try:
        from app.analyze import analyze
        from app.explain import explain
        with _LOCK:
            return jsonable_encoder(explain(analyze(t)))
    except HTTPException:
        raise
    except Exception as e:
        raise _fail(e)
