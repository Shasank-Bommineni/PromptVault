"""Preset sample leaks endpoint."""

from __future__ import annotations

from fastapi import APIRouter

from app.samples import SAMPLES

router = APIRouter(tags=["samples"])


@router.get("/samples")
def get_samples() -> list[dict[str, str]]:
    """Return the single-source-of-truth preset samples."""
    return SAMPLES
