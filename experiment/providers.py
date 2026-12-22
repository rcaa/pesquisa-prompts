"""Provider clients for GroqCloud API and Google Gemini API with temperature control and retries."""

from __future__ import annotations

import os
import time
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from typing import Any, Callable, Dict, Optional, TypeVar

T = TypeVar("T")


@dataclass
class GenerationResult:
    raw_text: str
    reasoning_text: Optional[str]
    provider: str
    api_model_requested: str
    api_model_resolved: Optional[str]
    system_fingerprint: Optional[str]
    finish_reason: Optional[str]
    prompt_tokens: Optional[int]
    completion_tokens: Optional[int]
    reasoning_tokens: Optional[int]
    total_tokens: Optional[int]
    latency_seconds: float
    timestamp_utc: str
    sdk_version: Optional[str]

    def to_metadata(self) -> Dict[str, Any]:
        d = asdict(self)
        d.pop("raw_text", None)
        d.pop("reasoning_text", None)
        d["has_reasoning_text"] = bool(self.reasoning_text)
        return d


def _is_retryable_error(exc: Exception) -> bool:
    name = type(exc).__name__.lower()
    msg = str(exc).lower()
    # Never retry payload-too-large / hard quota errors (HTTP 413)
    if "413" in msg or "request too large" in msg or "reduce your message size" in msg:
        return False
    retry_signals = (
        "ratelimit",
        "rate_limit",
        "429",
        "resource_exhausted",
        "timeout",
        "timed out",
        "500",
        "502",
        "503",
        "504",
        "internalserver",
        "serviceunavailable",
        "connection",
    )
    return any(sig in name or sig in msg for sig in retry_signals)


def _with_retries(
    fn: Callable[[], T],
    max_retries: int = 4,
    base_backoff: float = 5.0,
) -> T:
    attempt = 0
    while True:
        try:
            return fn()
        except Exception as exc:
            attempt += 1
            if attempt > max_retries or not _is_retryable_error(exc):
                raise
            sleep_s = base_backoff * (2 ** (attempt - 1))
            print(
                f"  [retry {attempt}/{max_retries}] {type(exc).__name__}: {exc}. "
                f"Sleeping {sleep_s:.1f}s..."
            )
            time.sleep(sleep_s)


class GroqProvider:
    def __init__(self, api_key: Optional[str] = None) -> None:
        key = api_key or os.environ.get("GROQ_API_KEY", "").strip()
        if not key:
            raise EnvironmentError(
                "GROQ_API_KEY is not set. Export GROQ_API_KEY or configure it in .env."
            )
        try:
            import groq
        except ImportError as exc:
            raise ImportError(
                "The 'groq' package is required. Install dependencies via: pip install -r requirements.txt"
            ) from exc

        self._sdk_version = getattr(groq, "__version__", None)
        self._client = groq.Groq(api_key=key, timeout=120.0)

    def generate(
        self,
        *,
        api_model: str,
        system_context: str,
        user_prompt: str,
        temperature: float = 0.0,
        top_p: float = 1.0,
        max_tokens: int = 8192,
        seed: Optional[int] = None,
        max_retries: int = 4,
    ) -> GenerationResult:
        kwargs: Dict[str, Any] = {
            "model": api_model,
            "messages": [
                {"role": "system", "content": system_context},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": temperature,
            "top_p": top_p,
            "max_tokens": max_tokens,
        }
        if seed is not None:
            kwargs["seed"] = seed

        t0 = time.perf_counter()
        resp = _with_retries(
            lambda: self._client.chat.completions.create(**kwargs),
            max_retries=max_retries,
        )
        latency = round(time.perf_counter() - t0, 3)

        choice = resp.choices[0]
        message = choice.message
        content = getattr(message, "content", None) or ""
        reasoning = getattr(message, "reasoning", None)
        usage = getattr(resp, "usage", None)

        return GenerationResult(
            raw_text=content,
            reasoning_text=reasoning,
            provider="groq",
            api_model_requested=api_model,
            api_model_resolved=getattr(resp, "model", None),
            system_fingerprint=getattr(resp, "system_fingerprint", None),
            finish_reason=getattr(choice, "finish_reason", None),
            prompt_tokens=getattr(usage, "prompt_tokens", None) if usage else None,
            completion_tokens=getattr(usage, "completion_tokens", None) if usage else None,
            reasoning_tokens=None,
            total_tokens=getattr(usage, "total_tokens", None) if usage else None,
            latency_seconds=latency,
            timestamp_utc=datetime.now(timezone.utc).isoformat(),
            sdk_version=self._sdk_version,
        )


class GeminiProvider:
    def __init__(self, api_key: Optional[str] = None) -> None:
        key = api_key or os.environ.get("GEMINI_API_KEY", "").strip()
        if not key:
            raise EnvironmentError(
                "GEMINI_API_KEY is not set. Export GEMINI_API_KEY or configure it in .env."
            )
        try:
            from google import genai
            from google.genai import types
        except ImportError as exc:
            raise ImportError(
                "The 'google-genai' package is required. Install dependencies via: pip install -r requirements.txt"
            ) from exc

        self._types = types
        self._sdk_version = getattr(genai, "__version__", None)
        self._client = genai.Client(
            api_key=key,
            http_options=types.HttpOptions(timeout=120_000),
        )

    def generate(
        self,
        *,
        api_model: str,
        system_context: str,
        user_prompt: str,
        temperature: float = 0.0,
        top_p: float = 1.0,
        max_tokens: int = 8192,
        seed: Optional[int] = None,
        max_retries: int = 4,
    ) -> GenerationResult:
        cfg_kwargs: Dict[str, Any] = {
            "system_instruction": system_context,
            "temperature": temperature,
            "top_p": top_p,
            "max_output_tokens": max_tokens,
        }
        if seed is not None:
            cfg_kwargs["seed"] = seed
        config = self._types.GenerateContentConfig(**cfg_kwargs)

        t0 = time.perf_counter()
        resp = _with_retries(
            lambda: self._client.models.generate_content(
                model=api_model,
                contents=user_prompt,
                config=config,
            ),
            max_retries=max_retries,
        )
        latency = round(time.perf_counter() - t0, 3)

        text = getattr(resp, "text", None) or ""
        usage = getattr(resp, "usage_metadata", None)
        finish_reason = None
        candidates = getattr(resp, "candidates", None)
        if candidates:
            fr = getattr(candidates[0], "finish_reason", None)
            finish_reason = str(fr) if fr is not None else None

        return GenerationResult(
            raw_text=text,
            reasoning_text=None,
            provider="gemini",
            api_model_requested=api_model,
            api_model_resolved=getattr(resp, "model_version", None),
            system_fingerprint=None,
            finish_reason=finish_reason,
            prompt_tokens=getattr(usage, "prompt_token_count", None) if usage else None,
            completion_tokens=getattr(usage, "candidates_token_count", None) if usage else None,
            reasoning_tokens=getattr(usage, "thoughts_token_count", None) if usage else None,
            total_tokens=getattr(usage, "total_token_count", None) if usage else None,
            latency_seconds=latency,
            timestamp_utc=datetime.now(timezone.utc).isoformat(),
            sdk_version=self._sdk_version,
        )
