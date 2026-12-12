"""Health check endpoint."""

from __future__ import annotations

from fastapi import APIRouter

from app.config import settings
from app.privacy.vault import vault_store

router = APIRouter(tags=["health"])


@router.get("/health")
def get_health() -> dict:
    """Return service status, model configuration, demo mode flag, and vault stats."""
    return {
        "status": "ok",
        "version": "1.0.0",
        "gemini_configured": bool(settings.gemini_api_key.strip()),
        "demo_mode": settings.is_demo_mode,
        "model": settings.gemini_model,
        "vault": vault_store.global_stats(),
    }
