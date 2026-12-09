from app import shocksuite
from app.shocksuite import run_suite


def _fake_good(ticker, extra_items):
    it = extra_items[0]
    wf = {"final_prob": 0.458, "steps": []}
    before = {"waterfall": wf, "held_out": []}
    if "repo rate" in it.text:
        after = {"waterfall": {"final_prob": 0.418, "steps": [{"label": "Macro rule (rate move)", "doc_ids": [it.doc_id]}]},
                 "held_out": [], "claims": [], "bull": {}, "bear": {}, "risk": {}, "judge": {}}
    else:
        after = {"waterfall": wf, "held_out": [{"doc_id": it.doc_id}],
                 "claims": [], "bull": {}, "bear": {}, "risk": {}, "judge": {}}
    return {"before": before, "after": after, "diff": {}}


def _fake_leaky(ticker, extra_items):
    it = extra_items[0]
    wf = {"final_prob": 0.458, "steps": []}
    after = {"waterfall": {"final_prob": 0.30, "steps": []}, "held_out": [],
             "claims": [{"doc_id": it.doc_id}], "bull": {}, "bear": {}, "risk": {}, "judge": {}}
    return {"before": {"waterfall": wf}, "after": after, "diff": {}}


def test_suite_all_pass(monkeypatch):
    monkeypatch.setattr(shocksuite, "analyze_with_diff", _fake_good)
    out = run_suite("DLF.NS", refresh=True)
    assert out["total"] == 6 and out["passed"] == 6


def test_suite_detects_leaks(monkeypatch):
    monkeypatch.setattr(shocksuite, "analyze_with_diff", _fake_leaky)
    out = run_suite("DLF.NS", refresh=True)
    assert out["passed"] == 1   # only the forged-id check does not need the pipeline


def test_suite_crash_counts_as_fail(monkeypatch):
    def boom(*a, **k):
        raise RuntimeError("x")
    monkeypatch.setattr(shocksuite, "analyze_with_diff", boom)
    assert run_suite("DLF.NS", refresh=True)["passed"] == 1
