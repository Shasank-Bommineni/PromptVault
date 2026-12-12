"""End-to-end API integration tests running in deterministic Demo Mode."""

from __future__ import annotations

import json

from app.config import settings
from app.samples import SAMPLES_BY_ID


def test_health_and_samples(client) -> None:
    health = client.get("/api/health")
    assert health.status_code == 200
    data = health.json()
    assert data["status"] == "ok"
    assert data["demo_mode"] is True
    assert "X-Request-ID" in health.headers

    samples = client.get("/api/samples")
    assert samples.status_code == 200
    items = samples.json()
    assert len(items) == 3
    assert {item["id"] for item in items} == {
        "aws_config",
        "patient_record",
        "startup_commit",
    }


def test_sanitize_samples_both_modes(client) -> None:
    aws_text = SAMPLES_BY_ID["aws_config"]["text"]
    resp = client.post(
        "/api/sanitize",
        json={"text": aws_text, "mode": "developer", "instruction": ""},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert len(body["entities"]) >= 11
    assert "[[AWS_ACCESS_KEY_ID_1]]" in body["sanitized_text"]
    assert "AKIA4T7Q2LMN7XZP3R6W" not in body["sanitized_text"]
    assert "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY" not in body["sanitized_text"]
    assert body["leak_guard"]["passed"] is True
    assert body["risk"]["band"] == "CRITICAL"

    patient_text = SAMPLES_BY_ID["patient_record"]["text"]
    resp2 = client.post(
        "/api/sanitize",
        json={"text": patient_text, "mode": "enterprise", "instruction": ""},
    )
    assert resp2.status_code == 200
    body2 = resp2.json()
    assert len(body2["entities"]) >= 10
    assert "4111 1111 1111 1111" not in body2["sanitized_text"]
    assert "527-84-1936" not in body2["sanitized_text"]


def test_analyze_end_to_end_audit_and_vault_purge(client) -> None:
    aws_text = SAMPLES_BY_ID["aws_config"]["text"]
    session_id = "test-session-tag"
    resp = client.post(
        "/api/analyze",
        json={
            "text": aws_text,
            "mode": "developer",
            "task": "fix_code",
            "instruction": "",
            "session_id": session_id,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["leak_guard"]["passed"] is True
    assert body["rehydration"]["replaced"] >= 1
    assert "wJalrXUtn" not in body["raw_response_text"]
    assert "[[AWS_SECRET_ACCESS_KEY" in body["raw_response_text"]
    assert "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY" in body["restored_response_text"]

    audit = client.get(f"/api/audit?limit=50&session_id={session_id}")
    assert audit.status_code == 200
    audit_dump = json.dumps(audit.json())
    assert "AKIA4T7Q" not in audit_dump
    assert "wJalrXUtn" not in audit_dump
    assert "Sup3rS3cret" not in audit_dump

    stats = client.get(f"/api/vault/stats?session_id={session_id}")
    assert stats.status_code == 200
    assert stats.json()["entries"] >= 1

    purge = client.post("/api/vault/purge", json={"session_id": session_id})
    assert purge.status_code == 200
    assert purge.json()["purged"] >= 1

    stats_after = client.get(f"/api/vault/stats?session_id={session_id}")
    assert stats_after.status_code == 200
    assert stats_after.json()["entries"] == 0


def test_shadow_twin_end_to_end(client) -> None:
    aws_text = SAMPLES_BY_ID["aws_config"]["text"]
    san = client.post(
        "/api/sanitize",
        json={
            "text": aws_text,
            "mode": "developer",
            "instruction": "",
            "masking_mode": "SHADOW_TWIN",
        },
    )
    assert san.status_code == 200
    sbody = san.json()
    assert sbody["masking_mode"] == "SHADOW_TWIN"
    assert sbody["shadow_twin_stats"]["mode"] == "SHADOW_TWIN"
    assert sbody["shadow_twin_stats"]["decoys_count"] >= 11
    assert sbody["shadow_twin_stats"]["real_bytes_leaked"] == 0
    assert "AKIA99SHADOW" in sbody["sanitized_text"]
    assert "AKIA4T7Q2LMN7XZP3R6W" not in sbody["sanitized_text"]

    ana = client.post(
        "/api/analyze",
        json={
            "text": aws_text,
            "mode": "developer",
            "task": "review",
            "instruction": "",
            "session_id": "test-session-shadow",
            "masking_mode": "SHADOW_TWIN",
        },
    )
    assert ana.status_code == 200
    abody = ana.json()
    assert abody["leak_guard"]["passed"] is True
    assert "AKIA99SHADOW" in abody["raw_response_text"]
    assert "AKIA4T7Q2LMN7XZP3R6W" not in abody["raw_response_text"]
    assert "AKIA4T7Q2LMN7XZP3R6W" in abody["restored_response_text"]
    assert "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY" in abody["restored_response_text"]


def test_validation_errors(client) -> None:
    empty_resp = client.post(
        "/api/analyze",
        json={"text": "   ", "mode": "developer", "task": "explain"},
    )
    assert empty_resp.status_code == 422
    assert empty_resp.json()["error"]["code"] == "EMPTY_TEXT"

    huge = "A" * (settings.max_input_chars + 1)
    huge_resp = client.post(
        "/api/analyze",
        json={"text": huge, "mode": "developer", "task": "explain"},
    )
    assert huge_resp.status_code == 422
    assert huge_resp.json()["error"]["code"] == "TEXT_TOO_LARGE"
