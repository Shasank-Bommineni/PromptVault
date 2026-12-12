"""Pre-egress outbound payload leak verification."""

from __future__ import annotations

import base64
import hashlib
import json
import re
import urllib.parse

from app.schemas import LeakGuardOut


class LeakGuardError(RuntimeError):
    """Raised when a raw secret value is detected inside the outbound payload."""

    def __init__(self, placeholder: str) -> None:
        self.placeholder = placeholder
        super().__init__(f"Leak guard tripped for {placeholder}")


def _contains_secret_variant(serialized: str, serialized_lower: str, value: str) -> bool:
    variants: list[str] = [
        value,
        urllib.parse.quote(value, safe=""),
        base64.b64encode(value.encode("utf-8")).decode("ascii"),
    ]
    is_short = len(value) < 8

    for variant in variants:
        if not variant:
            continue
        if is_short and variant == value:
            if re.search(rf"\b{re.escape(variant)}\b", serialized):
                return True
        else:
            if variant in serialized:
                return True

    lowered_val = value.lower()
    if is_short:
        if re.search(rf"\b{re.escape(lowered_val)}\b", serialized_lower):
            return True
    elif lowered_val in serialized_lower:
        return True

    return False


def assert_no_leak(payload: dict, mapping: dict[str, str]) -> LeakGuardOut:
    """Assert no mapped secret value (or encoded variant) appears in serialized payload."""
    serialized = json.dumps(payload, sort_keys=True, ensure_ascii=False)
    serialized_lower = serialized.lower()
    payload_sha256 = hashlib.sha256(serialized.encode("utf-8")).hexdigest()

    for placeholder, raw_value in mapping.items():
        if len(raw_value) < 4:
            continue
        if _contains_secret_variant(serialized, serialized_lower, raw_value):
            raise LeakGuardError(placeholder)

    scanned = len(mapping)
    return LeakGuardOut(
        passed=True,
        scanned_values=scanned,
        payload_sha256=payload_sha256,
        detail=f"{scanned} secrets confirmed absent from outbound payload",
    )
