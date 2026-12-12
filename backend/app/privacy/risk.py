"""Risk scoring, band classification, and regulatory compliance mapping."""

from __future__ import annotations

from collections import Counter

from app.privacy.types import ENTITY_SPECS, Entity
from app.schemas import RiskOut

COMPLIANCE_MAP: dict[str, tuple[str, ...]] = {
    "CREDIT_CARD": ("PCI-DSS",),
    "ACCOUNT_NUMBER": ("PCI-DSS",),
    "MRN": ("HIPAA",),
    "NAME": ("HIPAA", "GDPR/CCPA"),
    "DATE_OF_BIRTH": ("HIPAA", "GDPR/CCPA"),
    "ADDRESS": ("HIPAA", "GDPR/CCPA"),
    "SSN": ("HIPAA", "GDPR/CCPA"),
    "PHONE": ("HIPAA", "GDPR/CCPA"),
    "EMAIL": ("HIPAA", "GDPR/CCPA"),
    "AADHAAR": ("GDPR/CCPA",),
    "PAN_CARD": ("GDPR/CCPA",),
    "IPV4": ("GDPR/CCPA", "Internal Network"),
    "AWS_ACCESS_KEY_ID": ("Cloud IAM",),
    "AWS_SECRET_ACCESS_KEY": ("Cloud IAM",),
    "GCP_API_KEY": ("Cloud IAM",),
    "GITHUB_TOKEN": ("Cloud IAM",),
    "SLACK_TOKEN": ("Cloud IAM",),
    "ANTHROPIC_API_KEY": ("Cloud IAM",),
    "OPENAI_API_KEY": ("Cloud IAM",),
    "STRIPE_KEY": ("Cloud IAM",),
    "PRIVATE_KEY": ("Cloud IAM",),
    "BEARER_TOKEN": ("Cloud IAM",),
    "JWT": ("Cloud IAM",),
    "PASSWORD": ("Cloud IAM",),
    "DB_URI_POSTGRES": ("Cloud IAM",),
    "DB_URI_MONGO": ("Cloud IAM",),
    "DB_URI_MYSQL": ("Cloud IAM",),
    "DB_URI_REDIS": ("Cloud IAM",),
    "DB_URI_AMQP": ("Cloud IAM",),
    "DB_URI_MSSQL": ("Cloud IAM",),
    "DB_URI_COCKROACH": ("Cloud IAM",),
}

_CATEGORY_COMPLIANCE_FALLBACK: dict[str, tuple[str, ...]] = {
    "secret": ("Cloud IAM",),
    "credential": ("Cloud IAM",),
    "pii": ("GDPR/CCPA",),
    "network": ("Internal Network",),
}

_VERDICTS = {
    "LOW": "Low exposure. No credentials or identifiers of consequence detected.",
    "MEDIUM": "Moderate exposure. Personal identifiers detected — review before sending.",
    "HIGH": "High exposure. Live credentials and/or regulated PII detected.",
    "CRITICAL": "Critical exposure. Long-lived secrets or regulated PII present. Never send this raw.",
}

_EMPTY_VERDICT = "Clean. No sensitive entities detected — nothing was masked."


def frameworks_for_type(entity_type: str, category: str | None = None) -> tuple[str, ...]:
    """Return regulatory/security frameworks applicable to an entity type."""
    if entity_type in COMPLIANCE_MAP:
        return COMPLIANCE_MAP[entity_type]
    if entity_type.startswith("DB_URI_"):
        return ("Cloud IAM",)
    if category is not None and category in _CATEGORY_COMPLIANCE_FALLBACK:
        return _CATEGORY_COMPLIANCE_FALLBACK[category]
    return ()


def frameworks_for_entities(entities: list[Entity]) -> list[str]:
    """Return a deterministic sorted unique list of regulatory frameworks for entities."""
    frameworks: set[str] = set()
    for ent in entities:
        frameworks.update(frameworks_for_type(ent.entity_type, category=ent.category))
    return sorted(frameworks)


def _entity_weight(entity_type: str, custom_weights: dict[str, int] | None) -> int:
    """Resolve risk weight from built-in specs, custom rule weights, or fallback default."""
    if entity_type in ENTITY_SPECS:
        return ENTITY_SPECS[entity_type].weight
    if custom_weights is not None:
        return custom_weights.get(entity_type, 25)
    return 25


def compute_risk(
    entities: list[Entity],
    composed_len: int,
    custom_weights: dict[str, int] | None = None,
) -> RiskOut:
    """Compute bounded 0..100 risk score, band, entity counts, and verdict."""
    if not entities:
        return RiskOut(
            score=0,
            band="LOW",
            counts={},
            masked_char_ratio=0.0,
            verdict=_EMPTY_VERDICT,
            total_entities=0,
            compliance_frameworks=[],
        )

    score = min(100, sum(_entity_weight(e.entity_type, custom_weights) for e in entities))
    if score >= 75:
        band = "CRITICAL"
    elif score >= 50:
        band = "HIGH"
    elif score >= 20:
        band = "MEDIUM"
    else:
        band = "LOW"

    counts = dict(Counter(e.entity_type for e in entities))
    masked_chars = sum(e.length for e in entities)
    masked_char_ratio = round(masked_chars / max(composed_len, 1), 4)

    return RiskOut(
        score=score,
        band=band,
        counts=counts,
        masked_char_ratio=masked_char_ratio,
        verdict=_VERDICTS[band],
        total_entities=len(entities),
        compliance_frameworks=frameworks_for_entities(entities),
    )
