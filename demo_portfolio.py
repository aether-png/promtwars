import json
from app.portfolio import get_portfolio
p = get_portfolio(pace_s=45)
print(f"Paper portfolio, virtual Rs {p['capital']:,}")
for x in p["positions"]:
    print(f"{x['ticker']:<14}{x['sector']:<22}prob {x['prob']:.1%}  weight {x['weight']:.1%}  Rs {x['rupees']:,}  {x['limits_applied']}")
print(f"{'CASH':<36}weight {p['cash_weight']:.1%}  Rs {p['cash_rupees']:,}")
for s in p["stress_tests"]:
    print(f"STRESS {s['loss_pct']}% (Rs {s['loss_rupees']:,}): {s['name']}")
for n in p["notes"]:
    print("NOTE", n)
