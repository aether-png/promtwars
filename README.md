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

## AI tools and models used
- Coding assistant: Antigravity (Gemini 4 Hydrogen)
- LLM providers (OpenAI-compatible chat completions):
  - Primary: Groq (`PRIMARY_BASE_URL`, model configured via `PRIMARY_MODEL`)
  - Fallback: Cerebras (`FALLBACK_BASE_URL`, model configured via `FALLBACK_MODEL`)

## Risk disclosure
This project is for educational and research purposes only. It does not constitute investment advice, and all portfolio outputs are strictly for paper trading only.
