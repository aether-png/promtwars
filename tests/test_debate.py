from datetime import date, timedelta

import pytest

import app.debate as debate
from app.debate import (
    Argument,
    JudgeOut,
    SideOut,
    build_waterfall,
    prepare_claims,
    run_judge,
    run_side,
)
from app.schemas import Claim, Document, PriceStats


def _sample_docs() -> dict[str, Document]:
    return {
        "datasheet:DLF.NS": Document(
            doc_id="datasheet:DLF.NS",
            type="datasheet",
            date="2026-01-15",
            company_code="DLF.NS",
            source="Computed",
            text="DLF.NS 3-month return: 6.00%.",
        ),
        "yf:DLF.NS:news:1": Document(
            doc_id="yf:DLF.NS:news:1",
            type="news",
            date="2026-01-14",
            company_code="DLF.NS",
            source="Reuters",
            text="News text.",
        ),
    }


def _sample_stats(rel_strength_3m: float = 0.06) -> PriceStats:
    return PriceStats(
        ticker="DLF.NS",
        as_of="2026-01-15",
        last_close=850.0,
        ret_1m=0.02,
        ret_3m=0.06,
        ret_12m=0.2,
        vol_ann=0.25,
        max_drawdown_12m=-0.1,
        rel_strength_3m=rel_strength_3m,
        worst_4w_drop=-0.05,
    )


def test_prepare_claims_dedupes_and_caps_news_at_6() -> None:
    docs = _sample_docs()
    claims = [
        Claim(text="ds1", doc_id="datasheet:DLF.NS", quote="DLF.NS 3-month return: 6.00%."),
        Claim(text="n1", doc_id="yf:DLF.NS:news:1", quote="dup quote 1"),
        Claim(text="n1_dup", doc_id="yf:DLF.NS:news:1", quote="dup quote 1"),
    ] + [
        Claim(text=f"n{i}", doc_id="yf:DLF.NS:news:1", quote=f"unique news quote {i}")
        for i in range(2, 10)
    ]

    prepared = prepare_claims(claims, docs)
    news_items = [c for c in prepared if c["doc_id"] == "yf:DLF.NS:news:1"]
    ds_items = [c for c in prepared if c["doc_id"] == "datasheet:DLF.NS"]

    assert len(ds_items) == 1
    assert len(news_items) == 6
    assert [c["i"] for c in prepared] == list(range(len(prepared)))
    assert prepared[1]["date"] == "2026-01-14"


def test_invalid_claim_ids_dropped_and_bear_index_99_dropped(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    prepared = [{"i": 0, "text": "c0", "doc_id": "d0", "date": "2026-01-15", "quote": "q0"}]

    def fake_llm(_prompt: str, _schema: type) -> SideOut:
        return SideOut(
            arguments=[
                Argument(point="Only invalid id", claim_ids=[99]),
                Argument(point="Mixed ids", claim_ids=[0, 99]),
            ]
        )

    monkeypatch.setattr(debate, "call_llm_json", fake_llm)

    bear_args = run_side("Bear", prepared)
    assert len(bear_args) == 1
    assert bear_args[0].point == "Mixed ids"
    assert bear_args[0].claim_ids == [0]


def test_judge_adjustment_clamped(monkeypatch: pytest.MonkeyPatch) -> None:
    prepared = [{"i": 0, "text": "c0", "doc_id": "d0", "date": "2026-01-15", "quote": "q0"}]

    monkeypatch.setattr(
        debate,
        "call_llm_json",
        lambda *_args, **_kwargs: JudgeOut(adjustment_pts=25.0, reason="Too high", claim_ids=[0, 42]),
    )
    high = run_judge([], [], [], prepared)
    assert high.adjustment_pts == 10.0
    assert high.claim_ids == [0]

    monkeypatch.setattr(
        debate,
        "call_llm_json",
        lambda *_args, **_kwargs: JudgeOut(adjustment_pts=-40.0, reason="Too low", claim_ids=[0]),
    )
    low = run_judge([], [], [], prepared)
    assert low.adjustment_pts == -10.0


def test_waterfall_final_prob_bounded_between_035_and_065() -> None:
    # Extreme upside: stock always beats benchmark -> raw_base=1.0 -> shrunk=0.75, +3 pts mom, +10 pts judge -> clipped to 0.65
    closes_up = [100.0 * (1.01 ** i) for i in range(40)]
    bench_flat = [100.0] * 40
    wf_high = build_waterfall(
        "DLF.NS",
        _sample_stats(rel_strength_3m=0.20),
        closes_up,
        bench_flat,
        JudgeOut(adjustment_pts=10.0, reason="Strong bull", claim_ids=[0]),
    )
    assert wf_high.final_prob == 0.65

    # Extreme downside: stock always loses -> raw_base=0.0 -> shrunk=0.25, -3 pts mom, -10 pts judge -> clipped to 0.35
    wf_low = build_waterfall(
        "DLF.NS",
        _sample_stats(rel_strength_3m=-0.20),
        bench_flat,
        closes_up,
        JudgeOut(adjustment_pts=-10.0, reason="Strong bear", claim_ids=[0]),
    )
    assert wf_low.final_prob == 0.35


def test_age_days_and_stale_prompt_annotation(monkeypatch: pytest.MonkeyPatch) -> None:
    old_date = (date.today() - timedelta(days=120)).isoformat()
    docs = {
        "datasheet:DLF.NS": Document(
            doc_id="datasheet:DLF.NS",
            type="datasheet",
            date=old_date,
            company_code="DLF.NS",
            source="Computed",
            text="Datasheet text.",
        ),
        "yf:DLF.NS:news:old": Document(
            doc_id="yf:DLF.NS:news:old",
            type="news",
            date=old_date,
            company_code="DLF.NS",
            source="Reuters",
            text="Old news text.",
        ),
    }
    claims = [
        Claim(text="ds claim", doc_id="datasheet:DLF.NS", quote="Datasheet text."),
        Claim(text="old news claim", doc_id="yf:DLF.NS:news:old", quote="Old news text."),
    ]

    prepared = prepare_claims(claims, docs)
    assert prepared[0]["age_days"] == 0
    assert prepared[1]["age_days"] == 120

    captured_prompts: list[str] = []

    def fake_llm(prompt: str, _schema: type) -> SideOut:
        captured_prompts.append(prompt)
        return SideOut(arguments=[Argument(point="Stale note", claim_ids=[1])])

    monkeypatch.setattr(debate, "call_llm_json", fake_llm)
    run_side("Risk", prepared)

    assert len(captured_prompts) == 1
    assert "age 120 days" in captured_prompts[0]
    assert "STALE" in captured_prompts[0]


def test_waterfall_debate_step_doc_ids_match_judge_claim_ids() -> None:
    prepared = [
        {"i": 0, "text": "c0", "doc_id": "datasheet:DLF.NS", "date": "2026-01-15", "age_days": 0, "quote": "q0"},
        {"i": 1, "text": "c1", "doc_id": "yf:DLF.NS:news:1", "date": "2026-01-14", "age_days": 5, "quote": "q1"},
        {"i": 2, "text": "c2", "doc_id": "yf:DLF.NS:news:1", "date": "2026-01-14", "age_days": 5, "quote": "q2"},
    ]
    closes = [100.0 + i for i in range(40)]
    bench = [100.0] * 40
    judge = JudgeOut(adjustment_pts=2.0, reason="Solid evidence", claim_ids=[0, 1, 2])

    wf = build_waterfall("DLF.NS", _sample_stats(), closes, bench, judge, prepared=prepared)
    debate_step = wf.steps[2]
    assert debate_step.label == "Debate adjustment"
    assert debate_step.doc_ids == ["datasheet:DLF.NS", "yf:DLF.NS:news:1"]
