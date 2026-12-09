from app.citations import filter_claims, verify_claim
from app.schemas import Claim, Document


def _sample_docs() -> dict[str, Document]:
    return {
        "doc1": Document(
            doc_id="doc1",
            type="filing",
            date="2026-01-15",
            company_code="Company A17",
            source="NSE",
            text="Revenue grew 14.5% YoY to Rs 1,240 crore in Q3.",
        ),
        "doc2": Document(
            doc_id="doc2",
            type="news",
            date="2026-01-16",
            company_code="Company A17",
            source="Press",
            text="Operating margin expanded by 120 bps during the quarter.",
        ),
    }


def test_exact_match() -> None:
    docs = _sample_docs()
    claim = Claim(
        text="Revenue grew 14.5% YoY.",
        doc_id="doc1",
        quote="Revenue grew 14.5% YoY to Rs 1,240 crore",
    )
    result = verify_claim(claim, docs)
    assert result.ok is True


def test_whitespace_case_and_punctuation_differences() -> None:
    docs = _sample_docs()
    claim = Claim(
        text="Revenue grew.",
        doc_id="doc1",
        quote="  revenue   GREW 14.5% YoY to Rs 1240 crore!  ",
    )
    result = verify_claim(claim, docs)
    assert result.ok is True


def test_fabricated_quote() -> None:
    docs = _sample_docs()
    claim = Claim(
        text="Debt doubled.",
        doc_id="doc1",
        quote="Total debt doubled in Q3",
    )
    result = verify_claim(claim, docs)
    assert result.ok is False
    assert "not found" in result.reason


def test_wrong_doc_id() -> None:
    docs = _sample_docs()
    claim = Claim(
        text="Revenue grew.",
        doc_id="doc999",
        quote="Revenue grew 14.5% YoY",
    )
    result = verify_claim(claim, docs)
    assert result.ok is False
    assert "unknown doc_id" in result.reason


def test_missing_doc_id() -> None:
    docs = _sample_docs()
    claim = Claim(
        text="Revenue grew.",
        doc_id="",
        quote="Revenue grew 14.5% YoY",
    )
    result = verify_claim(claim, docs)
    assert result.ok is False
    assert "missing doc_id" in result.reason


def test_empty_quote() -> None:
    docs = _sample_docs()
    claim = Claim(
        text="Revenue grew.",
        doc_id="doc1",
        quote="   ",
    )
    result = verify_claim(claim, docs)
    assert result.ok is False
    assert "empty quote" in result.reason


def test_too_short_quote() -> None:
    docs = _sample_docs()
    claim = Claim(
        text="Revenue grew.",
        doc_id="doc1",
        quote="Revenue",
    )
    result = verify_claim(claim, docs)
    assert result.ok is False
    assert "shorter than 8" in result.reason


def test_quote_in_different_document() -> None:
    docs = _sample_docs()
    claim = Claim(
        text="Margin expanded.",
        doc_id="doc1",
        quote="Operating margin expanded by 120 bps",
    )
    result = verify_claim(claim, docs)
    assert result.ok is False
    assert "not found" in result.reason


def test_shifted_decimal_rejected() -> None:
    docs = {
        "doc_num": Document(
            doc_id="doc_num",
            type="datasheet",
            date="2026-01-15",
            company_code="Company A17",
            source="Computed",
            text="Company A17 12-month return: 15.56%.",
        )
    }
    claim = Claim(
        text="Return was 155.6%.",
        doc_id="doc_num",
        quote="12-month return: 155.6%",
    )
    result = verify_claim(claim, docs)
    assert result.ok is False
    assert "not found" in result.reason


def test_filter_claims() -> None:
    docs = _sample_docs()
    valid = Claim(
        text="Margin expanded.",
        doc_id="doc2",
        quote="Operating margin expanded by 120 bps",
    )
    invalid = Claim(
        text="Fabricated.",
        doc_id="doc2",
        quote="Net profit tripled this year",
    )
    kept, dropped = filter_claims([valid, invalid], docs)
    assert kept == [valid]
    assert len(dropped) == 1
    assert dropped[0][0] == invalid
    assert "not found" in dropped[0][1]
