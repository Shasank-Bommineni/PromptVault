"""Pydantic v2 request and response schemas for PromptVault HTTP API."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class CustomRuleIn(BaseModel):
    """User-defined regex detection rule supplied per request."""

    name: str
    pattern: str
    category: Literal["secret", "credential", "pii", "network"] = "secret"
    weight: int = Field(default=25, ge=1, le=50)


class AnalyzeRequest(BaseModel):
    """Request payload for full sanitize -> leak-guard -> LLM -> rehydrate flow."""

    text: str
    mode: Literal["developer", "enterprise"] = "developer"
    task: Literal["explain", "fix_code", "review", "summarize", "custom"] = "explain"
    instruction: str = ""
    session_id: str | None = None
    masking_mode: Literal["SHADOW_TWIN", "TAG_MODE"] = "TAG_MODE"
    custom_rules: list[CustomRuleIn] = Field(default_factory=list)


class SanitizeRequest(BaseModel):
    """Request payload for local-only X-Ray sanitization preview."""

    text: str
    mode: Literal["developer", "enterprise"] = "developer"
    instruction: str = ""
    masking_mode: Literal["SHADOW_TWIN", "TAG_MODE"] = "TAG_MODE"
    custom_rules: list[CustomRuleIn] = Field(default_factory=list)
    session_id: str | None = None
    store_vault: bool = False


class EntityOut(BaseModel):
    """Detected sensitive entity metadata (never includes raw value)."""

    placeholder: str
    entity_type: str
    detector: str
    category: Literal["secret", "credential", "pii", "network"]
    start: int
    end: int
    length: int


class RiskOut(BaseModel):
    """Computed exposure score, band, and counts."""

    score: int
    band: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]
    counts: dict[str, int]
    masked_char_ratio: float
    verdict: str
    total_entities: int
    compliance_frameworks: list[str] = Field(default_factory=list)


class LeakGuardOut(BaseModel):
    """Proof that no mapped secret value exists in outbound payload JSON."""

    passed: bool
    scanned_values: int
    payload_sha256: str
    detail: str


class ShadowTwinStatsOut(BaseModel):
    """Optional additive telemetry for Shadow Twin masking mode."""

    mode: str
    decoys_count: int
    real_bytes_leaked: int = 0


class ModelOut(BaseModel):
    """Metadata for the LLM inference step."""

    name: str
    latency_ms: int
    demo_mode: bool
    fallback_used: bool


class AuditRowOut(BaseModel):
    """Metadata-only audit record (never stores raw secret values)."""

    id: str
    ts: str
    entity_type: str
    placeholder: str
    detector: str
    length: int
    sha256_prefix: str
    direction: Literal["outbound"]


class RehydrateOut(BaseModel):
    """Re-hydration summary for model output restoration."""

    replaced: int
    unresolved: list[str]
    warnings: list[str]


class SanitizeResponse(BaseModel):
    """Response from POST /api/sanitize."""

    request_id: str
    mode: str
    masking_mode: Literal["SHADOW_TWIN", "TAG_MODE"] = "TAG_MODE"
    sanitized_text: str
    outbound_payload: dict
    entities: list[EntityOut]
    risk: RiskOut
    leak_guard: LeakGuardOut
    payload_sha256: str
    warnings: list[str]
    shadow_twin_stats: ShadowTwinStatsOut | None = None


class AnalyzeResponse(SanitizeResponse):
    """Response from POST /api/analyze."""

    session_id: str
    raw_response_text: str
    restored_response_text: str
    model: ModelOut
    rehydration: RehydrateOut
    audit: list[AuditRowOut]


class RehydrateRequest(BaseModel):
    """Request payload for standalone output re-hydration."""

    text: str
    session_id: str


class RehydrateResponse(BaseModel):
    """Response from POST /api/rehydrate."""

    session_id: str
    restored_text: str
    rehydration: RehydrateOut


class SelfTestProbeOut(BaseModel):
    """Outcome and latency of a single deterministic in-memory security probe."""

    id: str
    name: str
    passed: bool
    latency_ms: int
    detail: str


class SelfTestResponse(BaseModel):
    """Response from POST /api/selftest."""

    passed: int
    total: int
    duration_ms: int
    probes: list[SelfTestProbeOut]


class ErrorBody(BaseModel):
    """Standardized error envelope body."""

    code: str
    message: str
    request_id: str
