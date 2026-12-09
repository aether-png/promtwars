# PromptWaves AI Research Desk

## Vertical
AI research desk for a frozen anonymised Indian market dataset (~50 NSE companies, codes like `Company A17`), built for a **first-time Indian retail investor** persona.

## Approach and logic
Pipeline: `ingest -> sanitise -> research -> debate (bull, bear, risk, judge) -> forecast -> citation check -> portfolio (position, sector, drawdown caps) -> explainer`.

Design: deterministic code handles data ingestion, prompt-injection and rumour sanitisation, base-rate probability shrinkage, citation verification (`{doc_id, quote}`) and portfolio risk caps. JSON-validated LLM calls handle research synthesis, the bull/bear/risk/judge debate and plain-language explanations. A classical ML model for the calibrated prior probability is planned, with the LLM judge adjusting it within a tight bound.

## How it works
```bash
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env       # Fill in API keys and model names
pytest
uvicorn app.main:app --reload
```

```text
app/       llm.py, schemas.py, citations.py, sanitize.py, main.py
tests/     test_citations.py, test_sanitize.py, test_health.py
spec.md    project rules and pipeline
```

## Assumptions
- **Dataset format not yet seen:** Data loading will live in a single adapter module once the frozen dataset schema is provided.
- **Paper trading only:** Educational research tool, not investment advice; no live order execution.
- **Probabilities shrunk toward the base rate:** Forecasts avoid extreme values and stay calibrated.
- **Deterministic citation check:** Every claim requires `{doc_id, quote}` verified in Python code against the source document text; unverified claims are dropped with no LLM in the loop.

## Status

| Stage | State |
|---|---|
| LLM client (Groq primary, fallback, retry, disk cache, pydantic JSON) | Done |
| Citation verifier (quote must exist in the source doc, min 8 chars) | Done |
| Injection and rumour scanner, trust tiers, quarantine log | Done |
| Data adapter, research agent, debate, forecast | In progress |
| Portfolio caps and stress test, UI with live "add feed item, re-run" | Planned |
| Brier backtest against the base-rate baseline | Planned |

## Security

- All feed and document text is treated as untrusted data, never as instructions.
- Rule-based scanner flags prompt injection, hidden HTML comments, zero-width characters and hype or fraud rumours. Flagged items go to a quarantine log.
- Citations are checked by plain Python string matching, with no LLM in the loop.
- Secrets live in `.env`, which is gitignored. `.env.example` lists the variables.

## Testing

`pytest` runs 15 tests covering the citation verifier (fabricated quotes, wrong `doc_id`, too-short quotes, empty input), the sanitiser (hidden injection, fake fraud rumour, zero-width trick, trust tiers, quarantine logging) and the health endpoint.

## Accessibility

The UI (in progress) will use labelled inputs, readable contrast and keyboard-usable controls.

## AI tools used
- Coding assistant: Antigravity (Gemini Hydrogen)
- Runtime LLM: Groq (`Llama 3.3 70B` via `PRIMARY_BASE_URL` / `PRIMARY_MODEL`), with Cerebras fallback (`FALLBACK_BASE_URL` / `FALLBACK_MODEL`)

## Risk disclosure
This project is for educational and research purposes only. It does not constitute investment advice, and all portfolio outputs are strictly for paper trading only.
