"""Risk scoring and band classification for detected entities."""

from __future__ import annotations

from collections import Counter

from app.privacy.types import ENTITY_SPECS, Entity
from app.schemas import RiskOut

_VERDICTS = {
    "LOW": "Low exposure. No credentials or identifiers of consequence detected.",
    "MEDIUM": "Moderate exposure. Personal identifiers detected — review before sending.",
    "HIGH": "High exposure. Live credentials and/or regulated PII detected.",
    "CRITICAL": "Critical exposure. Long-lived secrets or regulated PII present. Never send this raw.",
}

_EMPTY_VERDICT = "Clean. No sensitive entities detected — nothing was masked."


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
    )
