import hashlib
import json
import os
import time
from dataclasses import dataclass
from pathlib import Path
from typing import TypeVar

import httpx
from pydantic import BaseModel, ValidationError

T = TypeVar("T", bound=BaseModel)

CACHE_DIR = Path(os.getenv("LLM_CACHE_DIR", ".llm_cache"))
RETRY_DELAY_SECONDS = 1.0
BACKOFF_429_SECONDS = (5.0, 10.0, 20.0)
MAX_RETRY_AFTER_SECONDS = 60.0
REQUEST_TIMEOUT_SECONDS = 30.0


@dataclass(frozen=True)
class ProviderConfig:
    """Configuration for an OpenAI-compatible chat-completions provider."""

    name: str
    base_url: str
    api_key: str
    model: str


def _load_dotenv(path: Path = Path(".env")) -> None:
    """Load key=value pairs from .env into os.environ if not already set."""
    if not path.is_file():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        key, value = stripped.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


def _load_providers(
    model_override: str | None = None, tier: str = "default"
) -> list[ProviderConfig]:
    """Load provider configs from environment variables for the requested tier."""
    _load_dotenv()
    if tier == "live":
        specs = [("live", "LIVE_BASE_URL", "LIVE_API_KEY", "LIVE_MODEL")]
    else:
        specs = [
            ("primary", "PRIMARY_BASE_URL", "PRIMARY_API_KEY", "PRIMARY_MODEL"),
            ("fallback", "FALLBACK_BASE_URL", "FALLBACK_API_KEY", "FALLBACK_MODEL"),
        ]
    providers: list[ProviderConfig] = []
    for name, url_var, key_var, model_var in specs:
        api_key = os.getenv(key_var, "").strip()
        base_url = os.getenv(url_var, "").strip()
        model = (
            model_override.strip()
            if name in {"primary", "live"} and model_override
            else os.getenv(model_var, "").strip()
        )
        if not api_key or not base_url or not model:
            continue
        providers.append(
            ProviderConfig(
                name=name,
                base_url=base_url.rstrip("/"),
                api_key=api_key,
                model=model,
            )
        )
    return providers


def _cache_path(model: str, prompt: str) -> Path:
    """Compute the disk cache file path for a (model, prompt) pair."""
    digest = hashlib.sha256(f"{model}\n{prompt}".encode("utf-8")).hexdigest()
    return CACHE_DIR / f"{digest}.json"


def _read_cache(model: str, prompt: str, schema_model: type[T]) -> T | None:
    """Return a cached validated model if present and valid."""
    path = _cache_path(model, prompt)
    if not path.is_file():
        return None
    try:
        return schema_model.model_validate_json(path.read_text(encoding="utf-8"))
    except (OSError, ValidationError):
        return None


def _write_cache(model: str, prompt: str, payload: BaseModel) -> None:
    """Persist a validated model response to disk cache."""
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    _cache_path(model, prompt).write_text(payload.model_dump_json(), encoding="utf-8")


def _strip_code_fences(text: str) -> str:
    """Remove optional markdown code fences around JSON output."""
    stripped = text.strip()
    if stripped.startswith("```"):
        lines = stripped.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        return "\n".join(lines).strip()
    return stripped


def _get_429_delay(response: httpx.Response, attempt: int) -> float:
    """Return sleep duration from Retry-After header (capped at 60s) or 5/10/20s backoff."""
    retry_after = response.headers.get("retry-after")
    if retry_after is not None:
        try:
            return min(max(0.0, float(retry_after)), MAX_RETRY_AFTER_SECONDS)
        except ValueError:
            pass
    idx = min(attempt, len(BACKOFF_429_SECONDS) - 1)
    return BACKOFF_429_SECONDS[idx]


def _post_chat_completion(
    client: httpx.Client, provider: ProviderConfig, prompt: str
) -> str:
    """Call OpenAI-compatible /chat/completions with retry on 429 or 5xx."""
    url = f"{provider.base_url}/chat/completions"
    headers = {
        "Authorization": f"Bearer {provider.api_key}",
        "Content-Type": "application/json",
    }
    body = {
        "model": provider.model,
        "messages": [{"role": "user", "content": prompt}],
        "response_format": {"type": "json_object"},
    }

    for attempt in range(2):
        response = client.post(url, headers=headers, json=body)
        if response.status_code == 429:
            if attempt == 0:
                time.sleep(_get_429_delay(response, attempt))
                continue
        elif 500 <= response.status_code < 600:
            if attempt == 0:
                time.sleep(RETRY_DELAY_SECONDS)
                continue
        elif 400 <= response.status_code < 500:
            raise httpx.HTTPStatusError(
                f"HTTP {response.status_code}: {response.text[:500]}",
                request=response.request,
                response=response,
            )
        response.raise_for_status()
        data = response.json()
        return data["choices"][0]["message"]["content"]

    raise RuntimeError(f"Provider {provider.name} failed after retry")


def call_llm_json(
    prompt: str,
    schema_model: type[T],
    model: str | None = None,
    tier: str = "default",
) -> T:
    """Call an LLM provider, validate JSON with Pydantic, retry once on invalid JSON, and fallback."""
    providers = _load_providers(model_override=model, tier=tier)
    if not providers:
        raise RuntimeError("No LLM provider configured with API key, base URL, and model.")

    last_error: Exception | None = None
    with httpx.Client(timeout=REQUEST_TIMEOUT_SECONDS) as client:
        for provider in providers:
            cached = _read_cache(provider.model, prompt, schema_model)
            if cached is not None:
                return cached

            for _ in range(2):
                try:
                    raw = _post_chat_completion(client, provider, prompt)
                    cleaned = _strip_code_fences(raw)
                    parsed = schema_model.model_validate_json(cleaned)
                    _write_cache(provider.model, prompt, parsed)
                    return parsed
                except (json.JSONDecodeError, ValidationError, KeyError, IndexError) as exc:
                    last_error = exc
                    continue
                except httpx.HTTPError as exc:
                    last_error = exc
                    break

    raise RuntimeError(f"All LLM providers failed: {last_error}") from last_error
