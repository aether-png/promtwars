import sys
from app.analyze import analyze
from app.explain import explain
t = sys.argv[1] if len(sys.argv) > 1 else "DLF.NS"
r = explain(analyze(t))
print(r["headline"]); print(); print(r["explanation"]); print()
for w in r["watch"]: print(" - watch:", w)
print(f"\n[source: {r['source']}]"); print(r["disclosure"])
