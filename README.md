# PromptWaves AI Research Desk

## Vertical
AI research desk for a frozen anonymised Indian market dataset (~50 NSE companies, codes like `Company A17`), built for a **first-time Indian retail investor** persona.

## Approach and logic
Pipeline: `ingest -> sanitise -> research -> debate (bull, bear, risk, judge) -> forecast -> citation check -> portfolio (position, sector, drawdown caps) -> explainer`.

Uses a hybrid **ML + LLM** approach: deterministic code handles data ingestion, prompt-injection/rumour sanitisation, base-rate probability shrinkage, citation verification (`{doc_id, quote}`), and portfolio risk caps, while structured JSON-validated LLM calls handle research synthesis, multi-perspective debate, and plain-language explanations.

## How it works
```bash
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env       # Fill in API keys and model names
pytest
uvicorn app.main:app --reload
```

## Assumptions
- **Dataset format not yet seen:** Data loading will live in a single adapter module once the frozen dataset schema is provided.
- **Paper trading only:** Educational research tool, not investment advice; no live order execution.
- **Probabilities shrunk toward the base rate:** Forecasts avoid extreme values and stay calibrated.
- **Deterministic citation check:** Every claim requires `{doc_id, quote}` verified in Python code against the source document text; unverified claims are dropped with no LLM in the loop.

## AI tools used
- Coding assistant: Antigravity (Gemini Hydrogen)
- Runtime LLM: Groq (`Llama 3.3 70B` via `PRIMARY_BASE_URL` / `PRIMARY_MODEL`), with Cerebras fallback (`FALLBACK_BASE_URL` / `FALLBACK_MODEL`)

## Risk disclosure
This project is for educational and research purposes only. It does not constitute investment advice, and all portfolio outputs are strictly for paper trading only.
