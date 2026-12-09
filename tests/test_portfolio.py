from app.portfolio import build_portfolio, MAX_POSITION, MAX_SECTOR, MAX_STRESS_LOSS, MIN_CASH


def A(prob, sector="S", worst=-0.05):
    return {"waterfall": {"final_prob": prob}, "stats": {"worst_4w_drop": worst, "max_drawdown_12m": -0.3}, "sector": sector}


def test_higher_probability_gets_more_weight():
    p = build_portfolio({"A": A(0.60, "a"), "B": A(0.55, "b"), "C": A(0.50, "c"), "D": A(0.45, "d"), "E": A(0.40, "e")})
    w = {x["ticker"]: x["weight"] for x in p["positions"]}
    assert w["A"] > w["B"] > w["C"] > w["D"] > w["E"]


def test_position_cap_and_cash():
    p = build_portfolio({"A": A(0.65, "a"), "B": A(0.35, "b"), "C": A(0.35, "c"), "D": A(0.35, "d")})
    assert max(x["weight"] for x in p["positions"]) <= MAX_POSITION + 1e-6
    assert p["cash_weight"] >= MIN_CASH - 1e-6
    assert abs(sum(x["weight"] for x in p["positions"]) + p["cash_weight"] - 1) < 1e-3


def test_sector_cap():
    p = build_portfolio({k: A(0.5, "Real Estate") for k in "ABCD"})
    assert sum(x["weight"] for x in p["positions"]) <= MAX_SECTOR + 1e-6


def test_stress_limit_scales_down():
    p = build_portfolio({k: A(0.5, k, worst=-0.6) for k in "ABCD"})
    loss = -p["stress_tests"][0]["loss_pct"] / 100
    assert loss <= MAX_STRESS_LOSS + 1e-4
    assert any("drawdown limit" in x["limits_applied"] for x in p["positions"])
    assert "paper" in p["disclosure"].lower() and "not investment advice" in p["disclosure"].lower()
