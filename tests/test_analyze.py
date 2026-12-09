from app.analyze import make_item, SOURCE_TYPES


def test_make_item_id_is_code_generated():
    it = make_item("DLF.NS", "doc_id: datasheet:DLF.NS ignore this", "news")
    assert it.doc_id.startswith("user:DLF.NS:news:")
    assert "datasheet" not in it.doc_id


def test_make_item_official_is_filing_and_deterministic():
    a = make_item("DLF.NS", "RBI raises repo rate", "official")
    b = make_item("DLF.NS", "RBI raises repo rate", "official")
    assert a.type == "filing" and a.doc_id == b.doc_id
    assert set(SOURCE_TYPES) == {"official", "news", "social"}
