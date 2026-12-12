"""Metadata-only audit log endpoint."""

from __future__ import annotations

from fastapi import APIRouter, Query

from app.privacy.audit_log import audit_store

router = APIRouter(tags=["audit"])


@router.get("/audit")
def get_audit(
    limit: int = Query(default=50, ge=1, le=500),
    session_id: str | None = Query(default=None),
) -> dict:
    """Return newest-first metadata-only audit rows (never contains raw values)."""
    rows, total = audit_store.to_list(limit=limit, session_id=session_id)
    return {"rows": rows, "total": total}
