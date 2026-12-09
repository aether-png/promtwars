import re
from pydantic import BaseModel

from app.schemas import Claim, Document

MIN_QUOTE_LENGTH = 8


class CitationResult(BaseModel):
    ok: bool
    reason: str


def _normalize(text: str) -> str:
    """Lowercase text, strip punctuation (keeping decimal '.' and numeric '-'), and collapse whitespace."""
    no_punct = re.sub(r"(?<!\d)\.|\.(?!\d)|-(?!\d)|[^\w\s.-]", "", text.lower())
    return " ".join(no_punct.split())


def verify_claim(claim: Claim, docs_by_id: dict[str, Document]) -> CitationResult:
    """Verify that claim.doc_id exists and claim.quote appears in that document."""
    if not claim.doc_id or not claim.doc_id.strip():
        return CitationResult(ok=False, reason="missing doc_id")

    doc = docs_by_id.get(claim.doc_id)
    if doc is None:
        return CitationResult(ok=False, reason=f"unknown doc_id: {claim.doc_id}")

    stripped_quote = claim.quote.strip()
    if not stripped_quote:
        return CitationResult(ok=False, reason="empty quote")

    if len(stripped_quote) < MIN_QUOTE_LENGTH:
        return CitationResult(ok=False, reason="quote shorter than 8 characters")

    norm_quote = _normalize(stripped_quote)
    if not norm_quote:
        return CitationResult(ok=False, reason="empty quote after normalisation")

    norm_doc = _normalize(doc.text)
    if norm_quote not in norm_doc:
        return CitationResult(ok=False, reason="quote not found in cited document")

    return CitationResult(ok=True, reason="ok")


def filter_claims(
    claims: list[Claim], docs_by_id: dict[str, Document]
) -> tuple[list[Claim], list[tuple[Claim, str]]]:
    """Partition claims into kept claims and (dropped_claim, reason) pairs."""
    kept: list[Claim] = []
    dropped_with_reasons: list[tuple[Claim, str]] = []
    for claim in claims:
        result = verify_claim(claim, docs_by_id)
        if result.ok:
            kept.append(claim)
        else:
            dropped_with_reasons.append((claim, result.reason))
    return kept, dropped_with_reasons
