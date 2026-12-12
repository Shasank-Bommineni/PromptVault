"""In-process ephemeral RAM vault with TTL eviction and RLock safety."""

from __future__ import annotations

import threading
import time
from dataclasses import dataclass, field


@dataclass
class _SessionEntry:
    mapping: dict[str, str] = field(default_factory=dict, repr=False)
    created_at: float = field(default_factory=time.monotonic)
    updated_at: float = field(default_factory=time.monotonic)


class EphemeralVault:
    """Session-scoped RAM-only mapping store. Never persists or logs values."""

    def __init__(self, ttl_seconds: int = 1800) -> None:
        self._ttl_seconds = max(1, int(ttl_seconds))
        self._lock = threading.RLock()
        self._sessions: dict[str, _SessionEntry] = {}

    def __repr__(self) -> str:
        with self._lock:
            return f"EphemeralVault(sessions={len(self._sessions)}, ttl_seconds={self._ttl_seconds})"

    def _evict_expired(self, now: float | None = None) -> None:
        current = time.monotonic() if now is None else now
        expired_ids = [
            sid
            for sid, entry in self._sessions.items()
            if (current - entry.updated_at) >= self._ttl_seconds
        ]
        for sid in expired_ids:
            entry = self._sessions.pop(sid, None)
            if entry is not None:
                entry.mapping.clear()

    def put_mapping(self, session_id: str, mapping: dict[str, str]) -> None:
        """Merge placeholder->secret pairs into the session's RAM vault."""
        now = time.monotonic()
        with self._lock:
            self._evict_expired(now)
            entry = self._sessions.get(session_id)
            if entry is None:
                entry = _SessionEntry(mapping=dict(mapping), created_at=now, updated_at=now)
                self._sessions[session_id] = entry
            else:
                entry.mapping.update(mapping)
                entry.updated_at = now

    def get_mapping(self, session_id: str) -> dict[str, str]:
        """Return a shallow copy of the session's active mapping, or empty dict."""
        now = time.monotonic()
        with self._lock:
            self._evict_expired(now)
            entry = self._sessions.get(session_id)
            if entry is None:
                return {}
            return dict(entry.mapping)

    def purge(self, session_id: str) -> int:
        """Destroy a single session's vault mapping and return count removed."""
        with self._lock:
            self._evict_expired()
            entry = self._sessions.pop(session_id, None)
            if entry is None:
                return 0
            count = len(entry.mapping)
            entry.mapping.clear()
            return count

    def purge_all(self) -> int:
        """Destroy all sessions and return total placeholder count removed."""
        with self._lock:
            total = sum(len(entry.mapping) for entry in self._sessions.values())
            for entry in self._sessions.values():
                entry.mapping.clear()
            self._sessions.clear()
            return total

    def stats(self, session_id: str) -> dict[str, int]:
        """Return metadata-only counts and TTL timing for one session."""
        now = time.monotonic()
        with self._lock:
            self._evict_expired(now)
            entry = self._sessions.get(session_id)
            if entry is None:
                return {"entries": 0, "age_seconds": 0, "ttl_remaining": 0}
            age = max(0, int(now - entry.updated_at))
            remaining = max(0, int(self._ttl_seconds - (now - entry.updated_at)))
            return {
                "entries": len(entry.mapping),
                "age_seconds": age,
                "ttl_remaining": remaining,
            }

    def global_stats(self) -> dict[str, int]:
        """Return aggregate active session and placeholder counts."""
        now = time.monotonic()
        with self._lock:
            self._evict_expired(now)
            return {
                "sessions": len(self._sessions),
                "placeholders": sum(len(entry.mapping) for entry in self._sessions.values()),
            }


def create_default_vault() -> EphemeralVault:
    """Create the process-wide in-memory vault from application settings."""
    from app.config import settings

    return EphemeralVault(ttl_seconds=settings.vault_ttl_seconds)


vault_store = create_default_vault()

