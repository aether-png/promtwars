import json
from pathlib import Path

import pytest

import app.adapter as adapter
from app.adapter import AdapterError, get_documents, get_prices, get_sector


def _sample_raw(ticker: str = "DLF.NS") -> dict:
    return {
        "ticker": ticker,
        "sector": "Real Estate",
        "prices": [
            {"date": "2026-01-03", "close": 810.5, "volume": 1200},
            {"date": "2026-01-01", "close": 800.0, "volume": 1000},
            {"date": "2026-01-02", "close": 805.0, "volume": 1100},
        ],
        "news": [
            {
                "title": "DLF posts strong bookings",
                "summary": "Pre-sales rose 15% YoY in Q3.",
                "publisher": "Reuters",
                "date": "2026-01-03",
                "link": "https://example.com/article-1",
            }
        ],
    }


def test_snapshot_written_and_filename_sanitized(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setattr(adapter, "SNAPSHOT_DIR", str(tmp_path))
    monkeypatch.setattr(adapter, "_fetch_raw", lambda ticker: _sample_raw(ticker))

    prices = get_prices("^NSEI")
    assert len(prices) == 3
    snap = tmp_path / "_NSEI.json"
    assert snap.is_file()
    saved = json.loads(snap.read_text(encoding="utf-8"))
    assert saved["news"][0]["link"] == "https://example.com/article-1"


def test_snapshot_fallback_when_fetch_raises(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setattr(adapter, "SNAPSHOT_DIR", str(tmp_path))
    snap = tmp_path / "DLF_NS.json"
    snap.write_text(json.dumps(_sample_raw("DLF.NS")), encoding="utf-8")

    def boom(_ticker: str) -> dict:
        raise RuntimeError("network down")

    monkeypatch.setattr(adapter, "_fetch_raw", boom)
    assert get_sector("DLF.NS") == "Real Estate"
    assert len(get_prices("DLF.NS")) == 3


def test_snapshot_fallback_when_prices_empty(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setattr(adapter, "SNAPSHOT_DIR", str(tmp_path))
    snap = tmp_path / "TCS_NS.json"
    snap.write_text(json.dumps(_sample_raw("TCS.NS")), encoding="utf-8")

    monkeypatch.setattr(
        adapter,
        "_fetch_raw",
        lambda ticker: {"ticker": ticker, "sector": "IT", "prices": [], "news": []},
    )
    prices = get_prices("TCS.NS")
    assert len(prices) == 3


def test_no_snapshot_and_no_network_raises_adapter_error(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setattr(adapter, "SNAPSHOT_DIR", str(tmp_path))
    monkeypatch.setattr(
        adapter, "_fetch_raw", lambda _ticker: (_ for _ in ()).throw(TimeoutError("timeout"))
    )
    with pytest.raises(AdapterError):
        get_prices("RELIANCE.NS")


def test_empty_news_returns_empty_list(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setattr(adapter, "SNAPSHOT_DIR", str(tmp_path))
    raw = _sample_raw("DLF.NS")
    raw["news"] = []
    monkeypatch.setattr(adapter, "_fetch_raw", lambda _ticker: raw)

    assert get_documents("DLF.NS") == []


def test_malformed_news_item_skipped(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setattr(adapter, "SNAPSHOT_DIR", str(tmp_path))
    raw = _sample_raw("DLF.NS")
    raw["news"] = [
        {"summary": "Missing title"},
        {"title": "   ", "summary": "Whitespace title"},
        "not-a-dict",
        {"title": "Valid headline"},
    ]
    monkeypatch.setattr(adapter, "_fetch_raw", lambda _ticker: raw)

    docs = get_documents("DLF.NS")
    assert len(docs) == 1
    assert docs[0].type == "news"
    assert docs[0].source == "Yahoo Finance"
    assert docs[0].company_code == "DLF.NS"
    assert docs[0].text == "Valid headline. "


def test_doc_id_stable_across_two_calls(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setattr(adapter, "SNAPSHOT_DIR", str(tmp_path))
    monkeypatch.setattr(adapter, "_fetch_raw", lambda ticker: _sample_raw(ticker))

    first = get_documents("DLF.NS")
    second = get_documents("DLF.NS")
    assert first[0].doc_id == second[0].doc_id
    assert first[0].doc_id.startswith("yf:DLF.NS:news:")


def test_prices_sorted_by_date(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setattr(adapter, "SNAPSHOT_DIR", str(tmp_path))
    monkeypatch.setattr(adapter, "_fetch_raw", lambda ticker: _sample_raw(ticker))

    prices = get_prices("DLF.NS")
    assert [p.date for p in prices] == ["2026-01-01", "2026-01-02", "2026-01-03"]


def test_duplicate_doc_id_keeps_first(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setattr(adapter, "SNAPSHOT_DIR", str(tmp_path))
    raw = _sample_raw("DLF.NS")
    raw["news"] = [
        {
            "title": "DLF posts strong bookings",
            "summary": "First summary.",
            "publisher": "Reuters",
            "date": "2026-01-03",
        },
        {
            "title": "DLF posts strong bookings",
            "summary": "Second summary.",
            "publisher": "Bloomberg",
            "date": "2026-01-03",
        },
    ]
    monkeypatch.setattr(adapter, "_fetch_raw", lambda _ticker: raw)

    docs = get_documents("DLF.NS")
    assert len(docs) == 1
    assert docs[0].source == "Reuters"
    assert "First summary." in docs[0].text
