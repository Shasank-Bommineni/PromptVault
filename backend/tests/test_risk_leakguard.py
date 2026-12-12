"""Unit tests for risk scoring and outbound leak guard."""

from __future__ import annotations

import base64
import urllib.parse

import pytest

from app.privacy.leakguard import LeakGuardError, assert_no_leak
from app.privacy.risk import compute_risk
from app.privacy.types import Entity


def _ent(entity_type: str, length: int = 10) -> Entity:
    return Entity(
        placeholder=f"[[{entity_type}_1]]",
        entity_type=entity_type,
        detector="test",
        category="secret",
        start=0,
        end=length,
        length=length,
    )


def test_risk_band_boundaries() -> None:
    assert compute_risk([], 100).band == "LOW"
    # 8 + 8 = 16 -> LOW
    assert compute_risk([_ent("EMAIL"), _ent("PHONE")], 100).band == "LOW"
    # 20 -> MEDIUM
    assert compute_risk([_ent("PASSWORD")], 100).band == "MEDIUM"
    # 25 + 20 + 4? -> 25 + 20 = 45 MEDIUM, 25 + 25 = 50 HIGH
    assert compute_risk([_ent("JWT"), _ent("PASSWORD")], 100).band == "MEDIUM"
    assert compute_risk([_ent("JWT"), _ent("JWT")], 100).band == "HIGH"
    # 40 + 30 = 70 HIGH; 40 + 35 = 75 CRITICAL
    assert compute_risk([_ent("PRIVATE_KEY"), _ent("OPENAI_API_KEY")], 100).band == "HIGH"
    assert compute_risk([_ent("PRIVATE_KEY"), _ent("AWS_SECRET_ACCESS_KEY")], 100).band == "CRITICAL"


def test_leak_guard_passes_and_trips() -> None:
    mapping = {"[[AWS_ACCESS_KEY_ID_1]]": "AKIA4T7Q2LMN7XZP3R6W"}
    clean_payload = {
        "model": "gemini-2.5-flash",
        "contents": [{"role": "user", "parts": [{"text": "key=[[AWS_ACCESS_KEY_ID_1]]"}]}],
    }
    res = assert_no_leak(clean_payload, mapping)
    assert res.passed is True
    assert res.scanned_values == 1
    assert len(res.payload_sha256) == 64

    dirty_payload = {
        "contents": [{"role": "user", "parts": [{"text": "key=AKIA4T7Q2LMN7XZP3R6W"}]}]
    }
    with pytest.raises(LeakGuardError):
        assert_no_leak(dirty_payload, mapping)

    b64 = base64.b64encode(b"AKIA4T7Q2LMN7XZP3R6W").decode("ascii")
    with pytest.raises(LeakGuardError):
        assert_no_leak({"text": b64}, mapping)

    quoted = urllib.parse.quote("Sup3r/Secret+Val", safe="")
    with pytest.raises(LeakGuardError):
        assert_no_leak({"text": quoted}, {"[[PASSWORD_1]]": "Sup3r/Secret+Val"})
