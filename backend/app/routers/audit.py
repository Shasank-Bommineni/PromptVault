"""Metadata-only audit log and zero-leak compliance export endpoints."""

from __future__ import annotations

from collections import Counter
from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Query
from fastapi.responses import PlainTextResponse

from app.privacy.audit_log import audit_store
from app.privacy.risk import frameworks_for_type
from app.privacy.vault import vault_store
from app.schemas import AuditRowOut

router = APIRouter(tags=["audit"])

_ZERO_LEAK_ATTESTATION = "Metadata-only export; zero raw secrets stored or transmitted."


def _md_cell(value: object) -> str:
    return str(value).replace("|", "\\|").replace("\r", " ").replace("\n", " ")


def _render_markdown_certificate(
    *,
    generated_at: str,
    session_id: str | None,
    total_events: int,
    entity_counts: dict[str, int],
    compliance_frameworks: dict[str, int],
    vault_stats: dict[str, int],
    rows: list[AuditRowOut],
) -> str:
    """Render a zero-leak Markdown compliance certificate from metadata-only audit rows."""
    scope = _md_cell(session_id) if session_id else "Global (all sessions)"
    lines = [
        "# PromptVault Compliance Certificate",
        "",
        f"- **Generated At:** `{generated_at}`",
        f"- **Session Scope:** `{scope}`",
        f"- **Total Sanitized Events:** {total_events}",
        f"- **Attestation:** Zero Real Bytes Leaked — {_ZERO_LEAK_ATTESTATION}",
        "",
        "## Ephemeral Vault Status",
        "",
        "| Metric | Value |",
        "| --- | ---: |",
    ]
    for key, val in vault_stats.items():
        lines.append(f"| `{_md_cell(key)}` | {val} |")

    lines.extend(
        [
            "",
            "## Regulatory Framework Breakdown",
            "",
            "| Framework | Matched Entities |",
            "| --- | ---: |",
        ]
    )
    if compliance_frameworks:
        for fw, count in compliance_frameworks.items():
            lines.append(f"| {_md_cell(fw)} | {count} |")
    else:
        lines.append("| _None detected_ | 0 |")

    lines.extend(
        [
            "",
            "## Entity Type Breakdown",
            "",
            "| Entity Type | Count |",
            "| --- | ---: |",
        ]
    )
    if entity_counts:
        for etype, count in entity_counts.items():
            lines.append(f"| `{_md_cell(etype)}` | {count} |")
    else:
        lines.append("| _None detected_ | 0 |")

    lines.extend(
        [
            "",
            "## Metadata-Only Audit Trail",
            "",
            "| Timestamp | Entity Type | Placeholder | Detector | Length | SHA-256 Prefix | Direction |",
            "| --- | --- | --- | --- | ---: | --- | --- |",
        ]
    )
    if rows:
        for row in rows:
            lines.append(
                "| "
                + " | ".join(
                    [
                        _md_cell(row.ts),
                        f"`{_md_cell(row.entity_type)}`",
                        f"`{_md_cell(row.placeholder)}`",
                        f"`{_md_cell(row.detector)}`",
                        str(row.length),
                        f"`{_md_cell(row.sha256_prefix)}`",
                        _md_cell(row.direction),
                    ]
                )
                + " |"
            )
    else:
        lines.append("| _No audit events recorded_ | - | - | - | 0 | - | - |")

    lines.append("")
    return "\n".join(lines)


@router.get("/audit")
def get_audit(
    limit: int = Query(default=50, ge=1, le=500),
    session_id: str | None = Query(default=None),
) -> dict:
    """Return newest-first metadata-only audit rows (never contains raw values)."""
    rows, total = audit_store.to_list(limit=limit, session_id=session_id)
    return {"rows": rows, "total": total}


@router.get("/audit/export")
def export_audit(
    session_id: str | None = Query(default=None),
    format: Literal["json", "markdown"] = Query(default="json"),
    limit: int = Query(default=500, ge=1, le=500),
):
    """Export a zero-leak compliance certificate in JSON or Markdown format."""
    effective_session = session_id if session_id else None
    rows, _ = audit_store.to_list(limit=limit, session_id=effective_session)
    vault_stats = (
        vault_store.stats(effective_session)
        if effective_session is not None
        else vault_store.global_stats()
    )

    entity_counts = dict(sorted(Counter(row.entity_type for row in rows).items()))
    framework_counts = Counter(
        fw for row in rows for fw in frameworks_for_type(row.entity_type)
    )
    compliance_frameworks = dict(sorted(framework_counts.items()))
    generated_at = datetime.now(timezone.utc).isoformat(timespec="seconds")

    if format == "markdown":
        certificate = _render_markdown_certificate(
            generated_at=generated_at,
            session_id=effective_session,
            total_events=len(rows),
            entity_counts=entity_counts,
            compliance_frameworks=compliance_frameworks,
            vault_stats=vault_stats,
            rows=rows,
        )
        return PlainTextResponse(
            content=certificate,
            media_type="text/markdown; charset=utf-8",
            headers={
                "Content-Disposition": 'attachment; filename="promptvault-compliance-certificate.md"'
            },
        )

    return {
        "generated_at": generated_at,
        "session_id": effective_session,
        "total_events": len(rows),
        "entity_counts": entity_counts,
        "compliance_frameworks": compliance_frameworks,
        "vault_stats": vault_stats,
        "zero_leak_attestation": _ZERO_LEAK_ATTESTATION,
        "rows": rows,
    }
