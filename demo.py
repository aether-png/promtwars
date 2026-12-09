import sys

from app.adapter import get_documents
from app.datasheet import build_datasheet
from app.extract import extract_with_rejections
from app.sanitize import scan_document
from app.schemas import Claim


def main() -> int:
    if len(sys.argv) < 2:
        print("Usage: python demo.py TICKER")
        return 1

    ticker = sys.argv[1]
    _, datasheet_doc = build_datasheet(ticker)
    docs = [datasheet_doc, *get_documents(ticker)]

    print(f"=== 1. Docs fetched ({len(docs)}) ===")
    for doc in docs:
        print(f"- {doc.doc_id} [{doc.type}] ({doc.source}, {doc.date})")

    print("\n=== 2. Sanitizer verdicts ===")
    kept_docs = []
    for doc in docs:
        verdict = scan_document(doc)
        if verdict.action == "quarantine":
            print(f"- {doc.doc_id}: QUARANTINE | reasons: {', '.join(verdict.reasons)}")
        else:
            print(f"- {doc.doc_id}: KEEP (tier={verdict.trust_tier})")
            kept_docs.append(doc)

    all_verified: list[Claim] = []
    all_rejected: list[tuple[Claim, str]] = []
    for doc in kept_docs:
        verified, rejected = extract_with_rejections(doc)
        all_verified.extend(verified)
        all_rejected.extend(rejected)

    print(f"\n=== 3. Verified claims ({len(all_verified)}) ===")
    for claim in all_verified:
        print(f"- [{claim.doc_id}] {claim.text} (quote: {claim.quote!r})")

    print(f"\n=== 4. Rejected claims ({len(all_rejected)}) ===")
    for claim, reason in all_rejected:
        print(f"- [{claim.doc_id}] {claim.text} | reason: {reason}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
