"""Core privacy endpoints: /sanitize, /analyze, /rehydrate, /selftest, /vault/purge, /vault/stats."""

from __future__ import annotations

import base64
import time
import urllib.parse
import uuid
from typing import Callable

from fastapi import APIRouter, Query, Request
from pydantic import BaseModel

from app.config import settings
from app.errors import AppError
from app.privacy.audit_log import audit_store
from app.privacy.engine import MaskResult, mask
from app.privacy.leakguard import LeakGuardError, assert_no_leak
from app.privacy.rehydrate import rehydrate
from app.privacy.risk import compute_risk
from app.privacy.vault import vault_store
from app.schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    CustomRuleIn,
    EntityOut,
    LeakGuardOut,
    ModelOut,
    RehydrateRequest,
    RehydrateResponse,
    SanitizeRequest,
    SanitizeResponse,
    SelfTestProbeOut,
    SelfTestResponse,
    ShadowTwinStatsOut,
)
from app.services.gemini import GeminiError, generate
from app.services.mock_llm import mock_response
from app.services.prompts import build_system_prompt

router = APIRouter(tags=["privacy"])


class PurgeRequest(BaseModel):
    """Request body for purging a session's in-memory vault."""

    session_id: str


def _validate_text(text: str) -> None:
    if not text.strip():
        raise AppError(422, "EMPTY_TEXT", "Input text must not be empty.")
    if len(text) > settings.max_input_chars:
        raise AppError(
            422,
            "TEXT_TOO_LARGE",
            f"Input exceeds maximum allowed length of {settings.max_input_chars} characters.",
        )


def _compose_text(text: str, instruction: str) -> str:
    trimmed = instruction.strip()
    return f"{trimmed}\n\n{text}" if trimmed else text


def _build_outbound_payload(sanitized_text: str, system_instruction: str) -> dict:
    return {
        "model": settings.gemini_model,
        "system_instruction": system_instruction,
        "contents": [{"role": "user", "parts": [{"text": sanitized_text}]}],
        "generation_config": {
            "temperature": 0.2,
            "top_p": 0.95,
            "max_output_tokens": 2048,
        },
    }


def _to_entity_outs(mask_res: MaskResult) -> list[EntityOut]:
    return [
        EntityOut(
            placeholder=e.placeholder,
            entity_type=e.entity_type,
            detector=e.detector,
            category=e.category,  # type: ignore[arg-type]
            start=e.start,
            end=e.end,
            length=e.length,
        )
        for e in mask_res.entities
    ]


def _run_leak_guard(outbound_payload: dict, mapping: dict[str, str]) -> LeakGuardOut:
    try:
        return assert_no_leak(outbound_payload, mapping)
    except LeakGuardError as exc:
        raise AppError(
            500,
            "LEAK_GUARD_TRIPPED",
            f"Outbound leak verification failed for {exc.placeholder}; request aborted.",
        ) from exc


def _shadow_stats(masking_mode: str, entity_count: int) -> ShadowTwinStatsOut | None:
    if masking_mode == "SHADOW_TWIN":
        return ShadowTwinStatsOut(
            mode="SHADOW_TWIN",
            decoys_count=entity_count,
            real_bytes_leaked=0,
        )
    return None


def _mask_with_custom_rules(
    composed: str,
    mode: str,
    masking_mode: str,
    custom_rules: list[CustomRuleIn],
) -> tuple[MaskResult, dict[str, int]]:
    """Run masking with validated custom rules and build per-entity risk weights."""
    try:
        mask_res = mask(
            composed,
            mode=mode,
            masking_mode=masking_mode,
            custom_rules=custom_rules,
        )
    except ValueError as exc:
        raise AppError(422, "INVALID_CUSTOM_RULE", str(exc)) from exc
    custom_weights = {
        f"CUSTOM_{rule.name.strip().upper()}": rule.weight
        for rule in custom_rules
    }
    return mask_res, custom_weights


@router.post("/sanitize", response_model=SanitizeResponse)
def sanitize_only(body: SanitizeRequest, request: Request) -> SanitizeResponse:
    """Perform local-only detection, masking, risk scoring, and leak verification."""
    _validate_text(body.text)
    request_id = getattr(request.state, "request_id", None) or uuid.uuid4().hex[:12]

    composed = _compose_text(body.text, body.instruction)
    mask_res, custom_weights = _mask_with_custom_rules(
        composed,
        mode=body.mode,
        masking_mode=body.masking_mode,
        custom_rules=body.custom_rules,
    )
    system_instruction = build_system_prompt(
        task="explain",
        instruction=body.instruction,
        masking_mode=body.masking_mode,
    )
    outbound_payload = _build_outbound_payload(mask_res.text, system_instruction)
    leak_guard = _run_leak_guard(outbound_payload, mask_res.mapping)
    if body.store_vault and body.session_id and mask_res.mapping:
        vault_store.put_mapping(body.session_id, mask_res.mapping)
    risk = compute_risk(
        mask_res.entities, len(composed), custom_weights=custom_weights
    )

    return SanitizeResponse(
        request_id=request_id,
        mode=body.mode,
        masking_mode=body.masking_mode,
        sanitized_text=mask_res.text,
        outbound_payload=outbound_payload,
        entities=_to_entity_outs(mask_res),
        risk=risk,
        leak_guard=leak_guard,
        payload_sha256=leak_guard.payload_sha256,
        warnings=list(mask_res.warnings),
        shadow_twin_stats=_shadow_stats(body.masking_mode, len(mask_res.entities)),
    )


@router.post("/analyze", response_model=AnalyzeResponse)
def analyze(body: AnalyzeRequest, request: Request) -> AnalyzeResponse:
    """Sanitize locally, verify zero-leak, call Gemini (or demo stub), and rehydrate."""
    _validate_text(body.text)
    request_id = getattr(request.state, "request_id", None) or uuid.uuid4().hex[:12]
    session_id = body.session_id or uuid.uuid4().hex

    composed = _compose_text(body.text, body.instruction)
    mask_res, custom_weights = _mask_with_custom_rules(
        composed,
        mode=body.mode,
        masking_mode=body.masking_mode,
        custom_rules=body.custom_rules,
    )
    system_instruction = build_system_prompt(
        task=body.task,
        instruction=body.instruction,
        masking_mode=body.masking_mode,
    )
    outbound_payload = _build_outbound_payload(mask_res.text, system_instruction)
    leak_guard = _run_leak_guard(outbound_payload, mask_res.mapping)

    vault_store.put_mapping(session_id, mask_res.mapping)
    warnings = list(mask_res.warnings)

    if settings.is_demo_mode:
        t0 = time.perf_counter()
        raw_response_text = mock_response(
            mask_res.text, mask_res.entities, body.task, body.mode
        )
        latency_ms = max(1, int((time.perf_counter() - t0) * 1000))
        model_out = ModelOut(
            name=settings.gemini_model,
            latency_ms=latency_ms,
            demo_mode=True,
            fallback_used=False,
        )
        warnings.append("DEMO_MODE")
    else:
        try:
            gem_res = generate(
                payload_text=mask_res.text,
                task=body.task,
                instruction=body.instruction,
                system_prompt=system_instruction,
                vault_values=mask_res.mapping.values(),
            )
            raw_response_text = gem_res.text
            model_out = ModelOut(
                name=gem_res.model_name,
                latency_ms=gem_res.latency_ms,
                demo_mode=False,
                fallback_used=gem_res.fallback_used,
            )
            warnings.extend(gem_res.warnings)
        except GeminiError:
            t0 = time.perf_counter()
            raw_response_text = mock_response(
                mask_res.text, mask_res.entities, body.task, body.mode
            )
            latency_ms = max(1, int((time.perf_counter() - t0) * 1000))
            model_out = ModelOut(
                name=settings.gemini_model,
                latency_ms=latency_ms,
                demo_mode=True,
                fallback_used=True,
            )
            warnings.append("GEMINI_ERROR_FALLBACK_TO_MOCK")

    restored_response_text, rehydration = rehydrate(raw_response_text, mask_res.mapping)
    for w in rehydration.warnings:
        if w not in warnings:
            warnings.append(w)

    risk = compute_risk(
        mask_res.entities, len(composed), custom_weights=custom_weights
    )
    audit_rows = audit_store.record_entities(
        mask_res.entities, mask_res.mapping, session_id=session_id
    )

    return AnalyzeResponse(
        request_id=request_id,
        mode=body.mode,
        masking_mode=body.masking_mode,
        sanitized_text=mask_res.text,
        outbound_payload=outbound_payload,
        entities=_to_entity_outs(mask_res),
        risk=risk,
        leak_guard=leak_guard,
        payload_sha256=leak_guard.payload_sha256,
        warnings=warnings,
        shadow_twin_stats=_shadow_stats(body.masking_mode, len(mask_res.entities)),
        session_id=session_id,
        raw_response_text=raw_response_text,
        restored_response_text=restored_response_text,
        model=model_out,
        rehydration=rehydration,
        audit=audit_rows,
    )


@router.post("/rehydrate", response_model=RehydrateResponse)
def rehydrate_text(body: RehydrateRequest) -> RehydrateResponse:
    """Restore placeholders or shadow decoys in external text from the session vault."""
    _validate_text(body.text)
    mapping = vault_store.get_mapping(body.session_id)
    restored_text, rehydration = rehydrate(body.text, mapping)
    return RehydrateResponse(
        session_id=body.session_id,
        restored_text=restored_text,
        rehydration=rehydration,
    )


@router.post("/vault/purge")
def purge_vault(body: PurgeRequest) -> dict:
    """Destroy all ephemeral placeholder mappings for the given session_id."""
    purged = vault_store.purge(body.session_id)
    return {"purged": purged, "session_id": body.session_id}


@router.get("/vault/stats")
def vault_stats(session_id: str = Query(...)) -> dict:
    """Return metadata-only entry count and TTL remaining for a session."""
    return vault_store.stats(session_id)


def _probe_leakguard_trip(payload_text: str, secret: str, variant_label: str) -> tuple[bool, str]:
    mapping = {"[[PASSWORD_1]]": secret}
    payload = {"contents": [{"role": "user", "parts": [{"text": payload_text}]}]}
    try:
        assert_no_leak(payload, mapping)
    except LeakGuardError:
        return True, f"LeakGuard tripped as expected on {variant_label} payload."
    return False, f"LeakGuard failed to trip on {variant_label} payload."


def _probe_leakguard_raw() -> tuple[bool, str]:
    secret = "pv_probe_raw_secret_987654"
    return _probe_leakguard_trip(f"token={secret}", secret, "raw secret")


def _probe_leakguard_url_encoded() -> tuple[bool, str]:
    secret = "Probe/Secret+Val=123"
    encoded = urllib.parse.quote(secret, safe="")
    return _probe_leakguard_trip(f"token={encoded}", secret, "URL-encoded secret")


def _probe_leakguard_base64() -> tuple[bool, str]:
    secret = "pv_probe_b64_secret_42"
    encoded = base64.b64encode(secret.encode("utf-8")).decode("ascii")
    return _probe_leakguard_trip(f"token={encoded}", secret, "Base64-encoded secret")


def _probe_overlap_db_uri() -> tuple[bool, str]:
    sample = "password=postgres://probe_app:ProbePass99!@10.42.7.19:5432/probe_db"
    res = mask(sample, mode="developer", masking_mode="TAG_MODE")
    types = [ent.entity_type for ent in res.entities]
    if types == ["DB_URI_POSTGRES"] and "10.42.7.19" not in res.text and "ProbePass99!" not in res.text:
        return True, "Overlap resolver prioritized DB_URI_POSTGRES over embedded password and IPv4."
    return False, f"Unexpected overlap resolution entity types: {types}."


def _probe_anthropic_vs_openai() -> tuple[bool, str]:
    sample = "key=sk-ant-api03-probeTokenAbCdEfGhIjKlMnOpQrStUv"
    res = mask(sample, mode="developer", masking_mode="TAG_MODE")
    types = [ent.entity_type for ent in res.entities]
    if types == ["ANTHROPIC_API_KEY"]:
        return True, "Anthropic prefix matched exclusively as ANTHROPIC_API_KEY (not OPENAI_API_KEY)."
    return False, f"Expected ['ANTHROPIC_API_KEY'], got {types}."


def _probe_luhn_verhoeff_reject() -> tuple[bool, str]:
    sample = "card=4111111111111112 aadhaar=234123412349"
    res = mask(sample, mode="enterprise", masking_mode="TAG_MODE")
    if not res.entities and res.text == sample:
        return True, "Invalid Luhn card and invalid Verhoeff Aadhaar checksums were rejected without false masking."
    return False, f"Checksum rejection failed; falsely matched {[e.entity_type for e in res.entities]}."


def _probe_env_ref_exclusion() -> tuple[bool, str]:
    sample = 'password=os.getenv("DB_PASS")'
    res = mask(sample, mode="developer", masking_mode="TAG_MODE")
    if not res.entities and res.text == sample:
        return True, "Environment variable lookup reference excluded from credential masking."
    return False, f"Env reference was falsely masked as {[e.entity_type for e in res.entities]}."


def _probe_shadow_twin_roundtrip() -> tuple[bool, str]:
    secret = "sk-proj-probeShadowCanaryKey1234567890ab"
    sample = f"api_key={secret}"
    res = mask(sample, mode="developer", masking_mode="SHADOW_TWIN")
    if secret in res.text or len(res.entities) != 1:
        return False, "Shadow Twin masking failed to replace target secret cleanly."
    lg = assert_no_leak({"contents": [{"parts": [{"text": res.text}]}]}, res.mapping)
    restored, reh = rehydrate(res.text, res.mapping)
    if lg.passed and restored == sample and reh.replaced == 1 and not reh.unresolved:
        return True, "Shadow Twin masked with decoy, passed LeakGuard, and round-trip rehydrated cleanly."
    return False, "Shadow Twin round-trip rehydration or LeakGuard verification failed."


_SELFTEST_PROBES: tuple[tuple[str, str, Callable[[], tuple[bool, str]]], ...] = (
    ("leakguard_raw", "LeakGuard Raw Secret Block", _probe_leakguard_raw),
    ("leakguard_url_encoded", "LeakGuard URL-Encoded Block", _probe_leakguard_url_encoded),
    ("leakguard_base64", "LeakGuard Base64 Block", _probe_leakguard_base64),
    ("overlap_db_uri", "DB URI Overlap Priority", _probe_overlap_db_uri),
    ("anthropic_vs_openai", "Anthropic vs OpenAI Guard", _probe_anthropic_vs_openai),
    ("luhn_verhoeff_reject", "Luhn & Verhoeff Checksum Rejection", _probe_luhn_verhoeff_reject),
    ("env_ref_exclusion", "Env Reference Exclusion", _probe_env_ref_exclusion),
    ("shadow_twin_roundtrip", "Shadow Twin Round-Trip", _probe_shadow_twin_roundtrip),
)


@router.post("/selftest", response_model=SelfTestResponse)
def run_selftest() -> SelfTestResponse:
    """Execute 8 fast in-memory adversarial probes without touching vault or audit stores."""
    suite_start = time.perf_counter()
    probe_results: list[SelfTestProbeOut] = []

    for probe_id, probe_name, probe_fn in _SELFTEST_PROBES:
        t0 = time.perf_counter()
        try:
            passed, detail = probe_fn()
        except Exception as exc:
            passed = False
            detail = f"Probe raised unexpected {type(exc).__name__}."
        latency_ms = max(0, int(round((time.perf_counter() - t0) * 1000)))
        probe_results.append(
            SelfTestProbeOut(
                id=probe_id,
                name=probe_name,
                passed=passed,
                latency_ms=latency_ms,
                detail=detail,
            )
        )

    duration_ms = max(0, int(round((time.perf_counter() - suite_start) * 1000)))
    passed_count = sum(1 for p in probe_results if p.passed)
    return SelfTestResponse(
        passed=passed_count,
        total=len(probe_results),
        duration_ms=duration_ms,
        probes=probe_results,
    )
