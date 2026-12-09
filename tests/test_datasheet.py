from datetime import date, timedelta

import pytest
from pydantic import ValidationError

import app.adapter as adapter
from app.adapter import PricePoint
from app.citations import verify_claim
from app.datasheet import build_datasheet, datasheet_claims
from app.schemas import ForecastWaterfall


def _make_series(closes: list[float], start: date = date(2026, 1, 1)) -> list[PricePoint]:
    return [
        PricePoint(
            date=(start + timedelta(days=i)).isoformat(),
            close=c,
            volume=1000,
        )
        for i, c in enumerate(closes)
    ]


def test_synthetic_prices_return_and_drawdown(monkeypatch: pytest.MonkeyPatch) -> None:
    # 80 trading days: rises from 100 to 200 over first 50 days, drops to 150 at day 60, then 160 at end
    stock_closes = [100.0 + (i * 2.0) for i in range(51)]  # 0..50 -> 100..200
    stock_closes += [200.0 - (i * 5.0) for i in range(1, 11)]  # 51..60 -> 195..150 (25% drop from 200)
    stock_closes += [150.0 + i for i in range(1, 20)]  # 61..79 -> 151..169
    assert len(stock_closes) == 80

    bench_closes = [100.0] * 80

    def fake_get_prices(ticker: str, days: int = 365) -> list[PricePoint]:
        if ticker == adapter.BENCHMARK:
            return _make_series(bench_closes)
        return _make_series(stock_closes)

    monkeypatch.setattr(adapter, "get_prices", fake_get_prices)

    stats, doc = build_datasheet("RELIANCE.NS")
    expected_12m = round((169.0 / 100.0) - 1.0, 4)
    expected_3m = round((169.0 / stock_closes[-1 - 63]) - 1.0, 4)
    expected_1m = round((169.0 / stock_closes[-1 - 21]) - 1.0, 4)

    assert stats.last_close == 169.0
    assert stats.ret_12m == expected_12m
    assert stats.ret_3m == expected_3m
    assert stats.ret_1m == expected_1m
    assert stats.rel_strength_3m == expected_3m  # benchmark return is 0
    assert stats.max_drawdown_12m == -0.25  # 200 -> 150
    assert stats.worst_4w_drop < 0.0
    assert stats.vol_ann > 0.0
    assert doc.type == "datasheet"


def test_fewer_than_70_rows_raises(monkeypatch: pytest.MonkeyPatch) -> None:
    short = _make_series([100.0] * 69)
    monkeypatch.setattr(adapter, "get_prices", lambda _t, days=365: short)

    with pytest.raises(ValueError, match="at least 70"):
        build_datasheet("TCS.NS")


def test_doc_text_contains_formatted_numbers_and_stable_doc_id(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    stock = _make_series([100.0 + i * 0.5 for i in range(75)])
    bench = _make_series([100.0 + i * 0.2 for i in range(75)])

    monkeypatch.setattr(
        adapter,
        "get_prices",
        lambda t, days=365: bench if t == adapter.BENCHMARK else stock,
    )

    stats1, doc1 = build_datasheet("INFY.NS")
    _, doc2 = build_datasheet("INFY.NS")

    assert doc1.doc_id == "datasheet:INFY.NS"
    assert doc1.doc_id == doc2.doc_id
    assert f"{stats1.last_close:.2f}" in doc1.text
    for val in (
        stats1.ret_1m,
        stats1.ret_3m,
        stats1.ret_12m,
        stats1.vol_ann,
        stats1.max_drawdown_12m,
        stats1.rel_strength_3m,
        stats1.worst_4w_drop,
    ):
        assert f"{val * 100:.2f}%" in doc1.text


def test_forecast_waterfall_final_prob_bounds() -> None:
    with pytest.raises(ValidationError):
        ForecastWaterfall(
            ticker="RELIANCE.NS",
            base_rate=0.5,
            steps=[],
            final_prob=0.34,
        )

    with pytest.raises(ValidationError):
        ForecastWaterfall(
            ticker="RELIANCE.NS",
            base_rate=0.5,
            steps=[],
            final_prob=0.66,
        )

    valid = ForecastWaterfall(
        ticker="RELIANCE.NS",
        base_rate=0.5,
        steps=[],
        final_prob=0.55,
    )
    assert valid.final_prob == 0.55


def test_datasheet_claims_and_verify_claim(monkeypatch: pytest.MonkeyPatch) -> None:
    stock = _make_series([100.0 + i * 0.5 for i in range(75)])
    bench = _make_series([100.0 + i * 0.2 for i in range(75)])

    monkeypatch.setattr(
        adapter,
        "get_prices",
        lambda t, days=365: bench if t == adapter.BENCHMARK else stock,
    )

    _, doc = build_datasheet("RELIANCE.NS")
    claims = datasheet_claims(doc)
    expected_lines = [line for line in doc.text.splitlines() if line.strip()]

    assert len(claims) == len(expected_lines)
    for claim in claims:
        assert claim.doc_id == doc.doc_id
        assert verify_claim(claim, {doc.doc_id: doc}).ok is True
