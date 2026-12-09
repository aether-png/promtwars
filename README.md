# PromptWaves AI Research Desk

## Overview
Project skeleton for the PromptWaves AI research desk on a frozen anonymised Indian market dataset. Built with Python 3.11 and FastAPI.

## How to run
```bash
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env       # Fill in API keys and model names
uvicorn app.main:app --reload
```

Run tests:
```bash
pytest
```

## Architecture
Placeholder — pipeline stages (`ingest -> sanitise -> research -> debate -> forecast -> citation check -> portfolio -> plain-language explainer`) will be implemented here.

## AI tools used
- Coding assistant: Antigravity (Gemini Hydrogen)
- Runtime LLM: Groq (`Llama 3.3 70B` via `PRIMARY_BASE_URL` / `PRIMARY_MODEL`), with Cerebras fallback (`FALLBACK_BASE_URL` / `FALLBACK_MODEL`)

## Risk disclosure
This project is for educational and research purposes only. It does not constitute investment advice, and all portfolio outputs are strictly for paper trading only.
