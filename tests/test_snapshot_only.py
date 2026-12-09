import json
from app import adapter


def test_snapshot_only_never_fetches(monkeypatch, tmp_path):
    monkeypatch.setattr(adapter, "SNAPSHOT_DIR", str(tmp_path))
    monkeypatch.setenv("SNAPSHOT_ONLY", "1")
    snap = adapter._snapshot_path("DLF.NS")
    snap.write_text(json.dumps({"prices": [], "news": [], "sector": "Real Estate"}), encoding="utf-8")

    def boom(t):
        raise AssertionError("live fetch attempted")
    monkeypatch.setattr(adapter, "_fetch_raw", boom)
    assert adapter._load_or_fetch("DLF.NS")["sector"] == "Real Estate"
