import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import yfinance as yf
from pydantic import BaseModel

from app.schemas import Document

UNIVERSE = [
    "HDFCBANK.NS",
    "TCS.NS",
    "RELIANCE.NS",
    "HINDUNILVR.NS",
    "MARUTI.NS",
    "SUNPHARMA.NS",
    "DLF.NS",
    "TATASTEEL.NS",
]
BENCHMARK = "^NSEI"
SNAPSHOT_DIR = "data/snapshots"


class AdapterError(Exception):
    """Raised when live data fetch fails and no snapshot is available."""


class PricePoint(BaseModel):
    date: str
    close: float
    volume: int


def _snapshot_path(ticker: str) -> Path:
    safe_name = ticker.replace("^", "_").replace(".", "_")
    return Path(SNAPSHOT_DIR) / f"{safe_name}.json"


def _fetch_raw(ticker: str) -> dict[str, Any]:
    """Fetch raw prices, sector, and news for a ticker via yfinance."""
    tk = yf.Ticker(ticker)
    hist = tk.history(period="2y")
    prices: list[dict[str, Any]] = []
    if hist is not None and not hist.empty:
        for idx, row in hist.iterrows():
            date_str = idx.strftime("%Y-%m-%d") if hasattr(idx, "strftime") else str(idx)[:10]
            close_val = float(row["Close"])
            vol_val = int(row["Volume"]) if row["Volume"] == row["Volume"] else 0
            prices.append({"date": date_str, "close": close_val, "volume": vol_val})

    info = tk.info or {}
    sector = info.get("sector") or "Unknown"
    news = tk.news or []
    return {
        "ticker": ticker,
        "sector": sector,
        "prices": prices,
        "news": news,
    }


def _load_or_fetch(ticker: str) -> dict[str, Any]:
    snap_path = _snapshot_path(ticker)
    import os as _os
    if _os.environ.get("SNAPSHOT_ONLY") == "1" and snap_path.is_file():
        return json.loads(snap_path.read_text(encoding="utf-8"))
    try:
        raw = _fetch_raw(ticker)
        if raw and raw.get("prices"):
            snap_path.parent.mkdir(parents=True, exist_ok=True)
            snap_path.write_text(json.dumps(raw, default=str), encoding="utf-8")
            return raw
    except Exception:
        pass

    if snap_path.is_file():
        try:
            return json.loads(snap_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            raise AdapterError(
                f"Failed to fetch {ticker} and snapshot {snap_path} is unreadable: {exc}"
            ) from exc

    raise AdapterError(
        f"Failed to fetch {ticker} (empty or failed response) and no snapshot exists at {snap_path}"
    )


def get_prices(ticker: str, days: int = 365) -> list[PricePoint]:
    """Return PricePoint items for ticker sorted ascending by date."""
    raw = _load_or_fetch(ticker)
    points = [PricePoint(**item) for item in raw.get("prices", [])]
    points.sort(key=lambda p: p.date)
    if days > 0:
        return points[-days:]
    return []


def get_sector(ticker: str) -> str:
    """Return sector string for ticker, or 'Unknown' if missing."""
    raw = _load_or_fetch(ticker)
    sector = raw.get("sector")
    return str(sector) if sector else "Unknown"


def _extract_news_fields(item: dict[str, Any]) -> tuple[str, str, str, str]:
    """Extract (title, summary, publisher, date) from flat or nested yfinance news item."""
    content = item.get("content") if isinstance(item.get("content"), dict) else item
    title = content.get("title") or item.get("title") or ""
    summary = content.get("summary") or item.get("summary") or ""

    publisher = item.get("publisher") or ""
    if not publisher and isinstance(content.get("provider"), dict):
        publisher = content["provider"].get("displayName") or ""
    if not isinstance(publisher, str) or not publisher.strip():
        publisher = "Yahoo Finance"

    raw_date = item.get("date") or content.get("pubDate") or item.get("providerPublishTime") or ""
    if isinstance(raw_date, (int, float)):
        date_str = datetime.fromtimestamp(raw_date, tz=timezone.utc).strftime("%Y-%m-%d")
    else:
        date_str = str(raw_date)

    return (
        title if isinstance(title, str) else "",
        summary if isinstance(summary, str) else "",
        publisher.strip(),
        date_str,
    )


def get_documents(ticker: str) -> list[Document]:
    """Convert raw news items for ticker into Document objects."""
    raw = _load_or_fetch(ticker)
    docs: list[Document] = []
    seen_ids: set[str] = set()
    for item in raw.get("news", []):
        if not isinstance(item, dict):
            continue
        title, summary, publisher, date_str = _extract_news_fields(item)
        if not title.strip():
            continue
        digest = hashlib.sha1(f"{title}{date_str}".encode("utf-8")).hexdigest()[:8]
        doc_id = f"yf:{ticker}:news:{digest}"
        if doc_id in seen_ids:
            continue
        seen_ids.add(doc_id)
        docs.append(
            Document(
                doc_id=doc_id,
                type="news",
                date=date_str,
                company_code=ticker,
                source=publisher,
                text=f"{title}. {summary}",
            )
        )
    return docs


def refresh_all() -> dict[str, Path]:
    """Fetch and snapshot all tickers in UNIVERSE plus BENCHMARK."""
    results: dict[str, Path] = {}
    for ticker in [*UNIVERSE, BENCHMARK]:
        _load_or_fetch(ticker)
        results[ticker] = _snapshot_path(ticker)
    return results
