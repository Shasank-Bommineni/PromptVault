"""Google Gemini SDK wrapper with defensive import, fallback model retry, and error scrubbing."""

from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Iterable

from app.config import settings

try:
    from google import genai
    from google.genai import types
except Exception:
    genai = None  # type: ignore[assignment]
    types = None  # type: ignore[assignment]

_client = None


class GeminiError(RuntimeError):
    """Sanitized upstream Gemini API error."""


@dataclass
class GeminiResult:
    """Outcome of a Gemini or fallback generation call."""

    text: str
    model_name: str
    latency_ms: int
    fallback_used: bool
    demo_mode: bool
    warnings: list[str] = field(default_factory=list)


def _get_client():
    global _client
    if _client is None:
        if genai is None:
            raise GeminiError("google-genai SDK is unavailable.")
        _client = genai.Client(api_key=settings.gemini_api_key)
    return _client


def _scrub_secret_values(message: str, vault_values: Iterable[str]) -> str:
    scrubbed = message
    for val in vault_values:
        if len(val) >= 4 and val in scrubbed:
            scrubbed = scrubbed.replace(val, "[REDACTED]")
    return scrubbed


def _extract_text(resp) -> str:
    try:
        text = resp.text
        if text:
            return text
    except Exception:
        pass

    try:
        candidates = getattr(resp, "candidates", None) or []
        if candidates:
            content = getattr(candidates[0], "content", None)
            parts = getattr(content, "parts", None) or []
            collected = [p.text for p in parts if getattr(p, "text", None)]
            return "".join(collected)
    except Exception:
        pass
    return ""


def _should_retry_fallback(exc: Exception) -> bool:
    msg = str(exc).lower()
    triggers = ("not found", "unsupported", "invalid model", "404", "permission")
    return any(t in msg for t in triggers)


def generate(
    payload_text: str,
    task: str,
    instruction: str,
    system_prompt: str,
    vault_values: Iterable[str] = (),
) -> GeminiResult:
    """Call Gemini with primary model and automatic fallback retry on model errors."""
    if genai is None or types is None:
        raise GeminiError("google-genai SDK is not installed.")

    start = time.perf_counter()
    client = _get_client()
    cfg = types.GenerateContentConfig(
        system_instruction=system_prompt,
        temperature=0.2,
        top_p=0.95,
        max_output_tokens=2048,
    )

    model_used = settings.gemini_model
    fallback_used = False
    warnings: list[str] = []

    try:
        resp = client.models.generate_content(
            model=model_used,
            contents=payload_text,
            config=cfg,
        )
    except Exception as exc:
        if _should_retry_fallback(exc) and settings.gemini_fallback_model != model_used:
            model_used = settings.gemini_fallback_model
            fallback_used = True
            warnings.append("FALLBACK_MODEL")
            try:
                resp = client.models.generate_content(
                    model=model_used,
                    contents=payload_text,
                    config=cfg,
                )
            except Exception as exc2:
                safe_msg = _scrub_secret_values(
                    f"{type(exc2).__name__}: {str(exc2)[:200]}",
                    vault_values,
                )
                raise GeminiError(safe_msg) from exc2
        else:
            safe_msg = _scrub_secret_values(
                f"{type(exc).__name__}: {str(exc)[:200]}",
                vault_values,
            )
            raise GeminiError(safe_msg) from exc

    latency_ms = max(1, int((time.perf_counter() - start) * 1000))
    text = _extract_text(resp)
    if not text:
        warnings.append("EMPTY_MODEL_RESPONSE")

    return GeminiResult(
        text=text,
        model_name=model_used,
        latency_ms=latency_ms,
        fallback_used=fallback_used,
        demo_mode=False,
        warnings=warnings,
    )
