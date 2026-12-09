import sys

from dotenv import load_dotenv

load_dotenv()

from app.debate import analyze_debate


def main() -> int:
    if len(sys.argv) < 2:
        print("Usage: python demo_debate.py TICKER")
        return 1

    ticker = sys.argv[1]
    result = analyze_debate(ticker)
    claims = result["claims"]
    claims_by_i = {c["i"]: c for c in claims}

    print(f"=== Prepared Claims ({len(claims)}) ===")
    for c in claims:
        print(f"[{c['i']}] {c['text']} ({c['doc_id']}, {c['date']})")

    for side_name in ("bull", "bear", "risk"):
        print(f"\n=== {side_name.upper()} ===")
        for arg in result[side_name]:
            cited = "; ".join(
                f"[{cid}] {claims_by_i[cid]['text']}"
                for cid in arg.claim_ids
                if cid in claims_by_i
            )
            print(f"- {arg.point}\n  Cites: {cited}")

    judge = result["judge"]
    print("\n=== JUDGE ===")
    print(f"Adjustment: {judge.adjustment_pts:+.1f} pts | Reason: {judge.reason}")

    wf = result["waterfall"]
    base_step, mom_step, deb_step = wf.steps
    print("\n=== WATERFALL ===")
    print(
        f"Base rate {base_step.prob_after * 100:.1f}% "
        f"-> Momentum {mom_step.delta_pts:+.1f} -> {mom_step.prob_after * 100:.1f}% "
        f"-> Debate {deb_step.delta_pts:+.1f} -> {wf.final_prob * 100:.1f}%"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
