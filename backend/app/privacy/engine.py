"""Deterministic sanitization and masking engine."""

from __future__ import annotations

import re
from dataclasses import dataclass, field

from app.privacy.detectors import Candidate, detect_candidates
from app.privacy.types import ENTITY_SPECS, Entity

_RESERVED_PLACEHOLDER_RE = re.compile(r"\[\[[A-Z0-9_]+\]\]")

_API_STYLE_SHADOW_TYPES = frozenset(
    {
        "AWS_SECRET_ACCESS_KEY",
        "GCP_API_KEY",
        "OPENAI_API_KEY",
        "STRIPE_KEY",
        "GITHUB_TOKEN",
        "ANTHROPIC_API_KEY",
        "SLACK_TOKEN",
        "BEARER_TOKEN",
        "JWT",
        "PASSWORD",
        "PRIVATE_KEY",
    }
)

_GOV_ID_SHADOW_TYPES = frozenset({"SSN", "PAN_CARD", "AADHAAR", "MRN", "ACCOUNT_NUMBER"})


@dataclass
class MaskResult:
    """Result of local-only sanitization."""

    text: str
    entities: list[Entity]
    mapping: dict[str, str] = field(repr=False)
    warnings: list[str]
    reserved: set[str]
    masking_mode: str = "TAG_MODE"


def _make_shadow_decoy(entity_type: str, idx: int) -> str:
    """Generate a format-preserving non-colliding synthetic decoy for idx >= 1."""
    if entity_type == "AWS_ACCESS_KEY_ID":
        return f"AKIA99SHADOW{idx:04d}FAKE"
    if entity_type in _API_STYLE_SHADOW_TYPES:
        return f"sk-shadow-canary-{idx:04d}-mock99"
    if entity_type.startswith("DB_URI_"):
        return f"postgresql://shadow_dev_{idx}:CanaryPass{idx}99@mock-db-{idx}.internal:5432/app_db"
    if entity_type == "EMAIL":
        return f"canary.user.{idx}@shadow-mock.test"
    if entity_type == "PHONE":
        return f"+1-555-019-{idx:04d}"
    if entity_type in _GOV_ID_SHADOW_TYPES:
        return f"999-00-{1000 + idx}"
    if entity_type == "CREDIT_CARD":
        return f"4111-1111-1111-{1000 + idx}"
    if entity_type == "IPV4":
        return f"10.255.{idx % 250}.{(idx * 7) % 250}"
    if entity_type == "NAME":
        return f"Canary Subject {idx}"
    if entity_type == "DATE_OF_BIRTH":
        return f"1990-01-{(idx % 28) + 1:02d}"
    if entity_type == "ADDRESS":
        return f"{100 + idx} Shadow Canary Lane, Mockville, ST 0000{idx % 10}"
    return f"sk-shadow-canary-{idx:04d}-mock99"


def _resolve_overlaps(candidates: list[Candidate]) -> list[Candidate]:
    """Select non-overlapping candidates ordered by (-priority, -length, start)."""
    ordered = sorted(
        candidates,
        key=lambda c: (-c.priority, -(c.end - c.start), c.start),
    )
    accepted: list[Candidate] = []
    for cand in ordered:
        if any(cand.start < a.end and a.start < cand.end for a in accepted):
            continue
        accepted.append(cand)
    accepted.sort(key=lambda c: c.start)
    return accepted


def mask(
    composed_text: str,
    mode: str = "developer",
    masking_mode: str = "TAG_MODE",
) -> MaskResult:
    """Detect sensitive spans and replace them deterministically."""
    warnings: list[str] = []
    reserved = set(_RESERVED_PLACEHOLDER_RE.findall(composed_text))
    if reserved:
        warnings.append("INPUT_CONTAINS_PLACEHOLDER_SYNTAX")

    candidates = detect_candidates(composed_text, mode=mode)
    accepted = _resolve_overlaps(candidates)

    counters: dict[str, int] = {}
    shadow_counter = 0
    value_map: dict[tuple[str, str], str] = {}
    used_tokens: set[str] = set()
    mapping: dict[str, str] = {}
    entities: list[Entity] = []

    parts: list[str] = []
    cursor = 0

    for span in accepted:
        key = (span.entity_type, span.value)
        if key in value_map:
            token = value_map[key]
        else:
            if masking_mode == "SHADOW_TWIN":
                while True:
                    shadow_counter += 1
                    candidate_token = _make_shadow_decoy(span.entity_type, shadow_counter)
                    if candidate_token not in used_tokens and candidate_token not in composed_text:
                        token = candidate_token
                        break
            else:
                n = counters.get(span.entity_type, 0)
                while True:
                    n += 1
                    candidate_token = f"[[{span.entity_type}_{n}]]"
                    if candidate_token not in reserved and candidate_token not in used_tokens:
                        counters[span.entity_type] = n
                        token = candidate_token
                        break
            value_map[key] = token
            used_tokens.add(token)
            mapping[token] = span.value

        parts.append(composed_text[cursor : span.start])
        parts.append(token)
        cursor = span.end

        spec = ENTITY_SPECS[span.entity_type]
        entities.append(
            Entity(
                placeholder=token,
                entity_type=span.entity_type,
                detector=span.detector_key,
                category=spec.category.value,
                start=span.start,
                end=span.end,
                length=span.end - span.start,
            )
        )

    parts.append(composed_text[cursor:])
    sanitized_text = "".join(parts)

    return MaskResult(
        text=sanitized_text,
        entities=entities,
        mapping=mapping,
        warnings=warnings,
        reserved=reserved,
        masking_mode=masking_mode,
    )
