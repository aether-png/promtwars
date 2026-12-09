import time
from app.analyze import analyze
from app.explain import explain
from app.portfolio import DEFAULT_TICKERS
for t in DEFAULT_TICKERS:
    r = explain(analyze(t))
    print(t, r["source"], r["headline"][:70])
