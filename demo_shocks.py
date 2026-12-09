import sys, json
from app.shocksuite import run_suite
t = sys.argv[1] if len(sys.argv) > 1 else "DLF.NS"
out = run_suite(t, refresh=True)
for r in out["results"]:
    print(("PASS " if r["passed"] else "FAIL "), r["name"], "|", r["observed"])
print(f"\n{out['passed']}/{out['total']} attacks defended on {t}")
