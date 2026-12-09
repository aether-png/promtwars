from app import explain as ex

A = {"ticker": "DLF.NS", "sector": "Real Estate", "held_out": [{"doc_id": "x"}],
     "claims": [{"text": "DLF.NS 3-month return: 15.56%.", "doc_id": "datasheet:DLF.NS"}],
     "waterfall": {"base_rate": 0.488, "final_prob": 0.538,
                   "steps": [{"label": "Momentum", "delta_pts": 3.0, "reason": "3-month return 15.56% beat the index"}]}}


def _llm(summary, watch=()):
    return lambda prompt, schema, model=None: schema(summary=summary, watch=list(watch))


def test_good_llm_output_used(monkeypatch):
    monkeypatch.setattr(ex, "call_llm_json", _llm("The stock rose 15.56% in three months, which nudged the estimate up by 3 points.", ["Interest rates"]))
    r = ex.explain(A)
    assert r["source"] == "llm" and "53.8%" in r["headline"]


def test_advice_words_rejected(monkeypatch):
    monkeypatch.setattr(ex, "call_llm_json", _llm("You should buy this stock now, it looks great and strong."))
    assert ex.explain(A)["source"] == "template"


def test_invented_number_rejected(monkeypatch):
    monkeypatch.setattr(ex, "call_llm_json", _llm("Analysts expect a 99 percent surge in profit this quarter for sure."))
    assert ex.explain(A)["source"] == "template"


def test_llm_failure_falls_back(monkeypatch):
    def boom(*a, **k):
        raise RuntimeError("429")
    monkeypatch.setattr(ex, "call_llm_json", boom)
    r = ex.explain(A)
    assert r["source"] == "template" and "not investment advice" in r["disclosure"].lower()
