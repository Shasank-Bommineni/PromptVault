"""Metadata-only in-memory ring buffer audit log (never stores raw secret values)."""

from __future__ import annotations

import hashlib
import threading
import uuid
from collections import deque
from datetime import datetime, timezone

from app.privacy.types import Entity
from app.schemas import AuditRowOut


class AuditLog:
    """Thread-safe bounded ring buffer of irreversible outbound masking metadata."""

    def __init__(self, max_rows: int = 500) -> None:
        self._lock = threading.Lock()
        self._rows: deque[tuple[str | None, AuditRowOut]] = deque(maxlen=max_rows)

    def record_entities(
        self,
        entities: list[Entity],
        mapping: dict[str, str],
        session_id: str | None = None,
    ) -> list[AuditRowOut]:
        """Append metadata-only audit entries for masked entities and return them."""
        now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")
        created: list[AuditRowOut] = []
        with self._lock:
            for ent in entities:
                raw_val = mapping.get(ent.placeholder, "")
                sha8 = hashlib.sha256(raw_val.encode("utf-8")).hexdigest()[:8]
                row = AuditRowOut(
                    id=uuid.uuid4().hex[:12],
                    ts=now_iso,
                    entity_type=ent.entity_type,
                    placeholder=ent.placeholder,
                    detector=ent.detector,
                    length=ent.length,
                    sha256_prefix=sha8,
                    direction="outbound",
                )
                self._rows.append((session_id, row))
                created.append(row)
        return created

    def to_list(self, limit: int = 50, session_id: str | None = None) -> tuple[list[AuditRowOut], int]:
        """Return (newest_first_rows, total_matching_count)."""
        with self._lock:
            matching = [
                row
                for sid, row in reversed(self._rows)
                if session_id is None or sid == session_id
            ]
        return matching[: max(0, limit)], len(matching)

    def clear(self) -> None:
        """Clear all audit rows."""
        with self._lock:
            self._rows.clear()


audit_store = AuditLog(max_rows=500)

