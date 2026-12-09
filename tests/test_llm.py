import json
from pathlib import Path
from typing import Any

import httpx
import pytest
from pydantic import BaseModel

import app.llm as llm


class _Reply(BaseModel):
    answer: str


def _make_response(
    status_code: int,
    payload: dict[str, Any] | None = None,
    headers: dict[str, str] | None = None,
    url: str = "https://api.groq.com/openai/v1/chat/completions",
) -> httpx.Response:
    req = httpx.Request("POST", url)
    if payload is not None:
        return httpx.Response(status_code, json=payload, headers=headers, request=req)
    return httpx.Response(status_code, text="", headers=headers, request=req)


def _ok_payload(content: str) -> dict[str, Any]:
    return {"choices": [{"message": {"content": content}}]}


def _set_env(monkeypatch: pytest.MonkeyPatch, with_fallback: bool = True) -> None:
    monkeypatch.setenv("PRIMARY_BASE_URL", "https://primary.test/v1")
    monkeypatch.setenv("PRIMARY_API_KEY", "pk-test")
    monkeypatch.setenv("PRIMARY_MODEL", "openai/gpt-oss-120b")
    if with_fallback:
        monkeypatch.setenv("FALLBACK_BASE_URL", "https://fallback.test/v1")
        monkeypatch.setenv("FALLBACK_API_KEY", "fk-test")
        monkeypatch.setenv("FALLBACK_MODEL", "qwen/qwen3.8-27b")
    else:
        monkeypatch.setenv("FALLBACK_BASE_URL", "")
        monkeypatch.setenv("FALLBACK_API_KEY", "")
        monkeypatch.setenv("FALLBACK_MODEL", "")


def test_429_with_retry_after_sleeps_then_succeeds(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    _set_env(monkeypatch, with_fallback=False)
    monkeypatch.setattr(llm, "CACHE_DIR", tmp_path)

    sleeps: list[float] = []
    monkeypatch.setattr(llm.time, "sleep", lambda s: sleeps.append(s))

    responses = [
        _make_response(429, headers={"retry-after": "120"}),
        _make_response(200, payload=_ok_payload('{"answer": "ok"}')),
    ]

    class FakeClient:
        def __init__(self, **_kwargs: Any) -> None:
            pass

        def __enter__(self) -> "FakeClient":
            return self

        def __exit__(self, *_args: Any) -> None:
            pass

        def post(self, *_args: Any, **_kwargs: Any) -> httpx.Response:
            return responses.pop(0)

    monkeypatch.setattr(llm.httpx, "Client", FakeClient)

    result = llm.call_llm_json("test prompt", _Reply)
    assert result.answer == "ok"
    assert sleeps == [60.0]


def test_429_twice_then_fallback_used(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    _set_env(monkeypatch, with_fallback=True)
    monkeypatch.setattr(llm, "CACHE_DIR", tmp_path)

    sleeps: list[float] = []
    monkeypatch.setattr(llm.time, "sleep", lambda s: sleeps.append(s))

    called_urls: list[str] = []
    responses = [
        _make_response(429),
        _make_response(429),
        _make_response(200, payload=_ok_payload('{"answer": "from_fallback"}')),
    ]

    class FakeClient:
        def __init__(self, **_kwargs: Any) -> None:
            pass

        def __enter__(self) -> "FakeClient":
            return self

        def __exit__(self, *_args: Any) -> None:
            pass

        def post(self, url: str, **_kwargs: Any) -> httpx.Response:
            called_urls.append(url)
            return responses.pop(0)

    monkeypatch.setattr(llm.httpx, "Client", FakeClient)

    result = llm.call_llm_json("fallback prompt", _Reply)
    assert result.answer == "from_fallback"
    assert sleeps == [5.0]
    assert called_urls == [
        "https://primary.test/v1/chat/completions",
        "https://primary.test/v1/chat/completions",
        "https://fallback.test/v1/chat/completions",
    ]


def test_429_twice_no_fallback_raises(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    _set_env(monkeypatch, with_fallback=False)
    monkeypatch.setattr(llm, "CACHE_DIR", tmp_path)
    monkeypatch.setattr(llm.time, "sleep", lambda _s: None)

    responses = [_make_response(429), _make_response(429)]

    class FakeClient:
        def __init__(self, **_kwargs: Any) -> None:
            pass

        def __enter__(self) -> "FakeClient":
            return self

        def __exit__(self, *_args: Any) -> None:
            pass

        def post(self, *_args: Any, **_kwargs: Any) -> httpx.Response:
            return responses.pop(0)

    monkeypatch.setattr(llm.httpx, "Client", FakeClient)

    with pytest.raises(RuntimeError, match="All LLM providers failed"):
        llm.call_llm_json("fail prompt", _Reply)


def test_model_override_changes_cache_key(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    _set_env(monkeypatch, with_fallback=False)
    monkeypatch.setattr(llm, "CACHE_DIR", tmp_path)

    sent_models: list[str] = []

    class FakeClient:
        def __init__(self, **_kwargs: Any) -> None:
            pass

        def __enter__(self) -> "FakeClient":
            return self

        def __exit__(self, *_args: Any) -> None:
            pass

        def post(self, _url: str, **kwargs: Any) -> httpx.Response:
            model = kwargs["json"]["model"]
            sent_models.append(model)
            return _make_response(200, payload=_ok_payload(json.dumps({"answer": model})))

    monkeypatch.setattr(llm.httpx, "Client", FakeClient)

    res_default = llm.call_llm_json("same prompt", _Reply)
    res_override = llm.call_llm_json("same prompt", _Reply, model="openai/gpt-oss-20b")

    assert res_default.answer == "openai/gpt-oss-120b"
    assert res_override.answer == "openai/gpt-oss-20b"
    assert sent_models == ["openai/gpt-oss-120b", "openai/gpt-oss-20b"]
    assert len(list(tmp_path.glob("*.json"))) == 2


def test_cached_call_makes_no_http_request(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    _set_env(monkeypatch, with_fallback=False)
    monkeypatch.setattr(llm, "CACHE_DIR", tmp_path)

    llm._write_cache("openai/gpt-oss-120b", "cached prompt", _Reply(answer="cached"))

    class BoomClient:
        def __init__(self, **_kwargs: Any) -> None:
            pass

        def __enter__(self) -> "BoomClient":
            return self

        def __exit__(self, *_args: Any) -> None:
            pass

        def post(self, *_args: Any, **_kwargs: Any) -> httpx.Response:
            raise AssertionError("HTTP request should not be made on cache hit")

    monkeypatch.setattr(llm.httpx, "Client", BoomClient)

    res = llm.call_llm_json("cached prompt", _Reply)
    assert res.answer == "cached"


def test_fallback_invalid_json_raises_clear_error(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    _set_env(monkeypatch, with_fallback=True)
    monkeypatch.setattr(llm, "CACHE_DIR", tmp_path)
    monkeypatch.setattr(llm.time, "sleep", lambda _s: None)

    responses = [
        _make_response(429),
        _make_response(429),
        _make_response(200, payload=_ok_payload("not valid json")),
        _make_response(200, payload=_ok_payload("{still bad")),
    ]

    class FakeClient:
        def __init__(self, **_kwargs: Any) -> None:
            pass

        def __enter__(self) -> "FakeClient":
            return self

        def __exit__(self, *_args: Any) -> None:
            pass

        def post(self, *_args: Any, **_kwargs: Any) -> httpx.Response:
            return responses.pop(0)

    monkeypatch.setattr(llm.httpx, "Client", FakeClient)

    with pytest.raises(RuntimeError, match="All LLM providers failed"):
        llm.call_llm_json("bad json prompt", _Reply)


def test_4xx_includes_first_500_chars_of_body(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    _set_env(monkeypatch, with_fallback=False)
    monkeypatch.setattr(llm, "CACHE_DIR", tmp_path)

    long_body = ("ERR_" * 150)[:600]
    req = httpx.Request("POST", "https://primary.test/v1/chat/completions")
    resp_400 = httpx.Response(400, text=long_body, request=req)

    class FakeClient:
        def __init__(self, **_kwargs: Any) -> None:
            pass

        def __enter__(self) -> "FakeClient":
            return self

        def __exit__(self, *_args: Any) -> None:
            pass

        def post(self, *_args: Any, **_kwargs: Any) -> httpx.Response:
            return resp_400

    monkeypatch.setattr(llm.httpx, "Client", FakeClient)

    with pytest.raises(RuntimeError) as exc_info:
        llm.call_llm_json("400 prompt", _Reply)

    msg = str(exc_info.value)
    assert long_body[:500] in msg
    assert long_body[:501] not in msg
