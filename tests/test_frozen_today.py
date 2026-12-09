from app import debate


def test_frozen_today(monkeypatch):
    monkeypatch.setenv("FROZEN_TODAY", "2026-12-09")
    assert debate._today().isoformat() == "2026-12-09"
