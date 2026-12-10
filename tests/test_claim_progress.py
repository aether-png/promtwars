import json

from fastapi.testclient import TestClient

from app import analyze
from app.main import app


def test_claim_progress_is_opt_in(monkeypatch):
    def fake_diff(ticker, items, *, progress=None):
        if progress:
            progress("Scanning")
            progress("Extracting")
            progress("Cached verdict")
        return {"after": {"ticker": ticker}, "diff": {"delta_pts": 0}}

    monkeypatch.setattr(analyze, "analyze_with_diff", fake_diff)
    payload = {"ticker": "DLF.NS", "text": "Test item", "source_type": "news"}
    with TestClient(app) as client:
        baseline = client.post("/api/analyze", json=payload)
        response = client.post("/api/analyze", json=payload, headers={"Accept": "application/x-ndjson"})
    assert baseline.status_code == response.status_code == 200
    events = [json.loads(line) for line in response.text.splitlines()]
    assert [event["stage"] for event in events[:-1]] == ["Scanning", "Extracting", "Cached verdict"]
    assert events[-1]["result"]["after"] == baseline.json()["after"] == {"ticker": "DLF.NS"}
    assert events[-1]["result"]["diff"] == baseline.json()["diff"]
