"""Wave 2 tests: regulatory compliance mapping, zero-leak audit export, and POST /api/selftest."""

from __future__ import annotations

import json

from app.privacy.audit_log import audit_store
from app.privacy.engine import mask
from app.privacy.risk import compute_risk
from app.privacy.types import ENTITY_SPECS, Entity
from app.privacy.vault import vault_store
from app.samples import SAMPLES_BY_ID
from app.schemas import RiskOut


def _make_entity(entity_type: str, category: str = "secret") -> Entity:
    return Entity(
        placeholder=f"[[{entity_type}_1]]",
        entity_type=entity_type,
        detector="test",
        category=category,
        start=0,
        end=10,
        length=10,
    )


def test_risk_out_compliance_frameworks_default_and_additive() -> None:
    legacy = RiskOut(
        score=0,
        band="LOW",
        counts={},
        masked_char_ratio=0.0,
        verdict="Clean.",
        total_entities=0,
    )
    assert "compliance_frameworks" in RiskOut.model_fields
    assert legacy.compliance_frameworks == []


def test_compliance_map_and_frameworks_for_entities() -> None:
    from app.privacy.risk import COMPLIANCE_MAP, frameworks_for_entities

    missing_specs = set(ENTITY_SPECS.keys()) - set(COMPLIANCE_MAP.keys())
    assert missing_specs == set(), f"Missing COMPLIANCE_MAP entries: {missing_specs}"

    assert frameworks_for_entities([]) == []
    assert compute_risk([], 100).compliance_frameworks == []

    # PCI-DSS
    assert "PCI-DSS" in frameworks_for_entities([_make_entity("CREDIT_CARD", "pii")])
    assert "PCI-DSS" in frameworks_for_entities([_make_entity("ACCOUNT_NUMBER", "pii")])

    # HIPAA + GDPR/CCPA
    hipaa_only = frameworks_for_entities([_make_entity("MRN", "pii")])
    assert hipaa_only == ["HIPAA"]

    ssn_fw = frameworks_for_entities([_make_entity("SSN", "pii")])
    assert set(ssn_fw) == {"HIPAA", "GDPR/CCPA"}

    email_fw = frameworks_for_entities([_make_entity("EMAIL", "pii")])
    assert set(email_fw) == {"HIPAA", "GDPR/CCPA"}

    aadhaar_fw = frameworks_for_entities([_make_entity("AADHAAR", "pii")])
    assert aadhaar_fw == ["GDPR/CCPA"]

    # Cloud IAM
    for iam_type in (
        "AWS_ACCESS_KEY_ID",
        "AWS_SECRET_ACCESS_KEY",
        "GCP_API_KEY",
        "GITHUB_TOKEN",
        "SLACK_TOKEN",
        "ANTHROPIC_API_KEY",
        "OPENAI_API_KEY",
        "STRIPE_KEY",
        "PRIVATE_KEY",
        "BEARER_TOKEN",
        "JWT",
        "PASSWORD",
        "DB_URI_POSTGRES",
        "DB_URI_MONGO",
    ):
        assert frameworks_for_entities([_make_entity(iam_type, "secret")]) == ["Cloud IAM"]

    # Internal Network + GDPR/CCPA
    ip_fw = frameworks_for_entities([_make_entity("IPV4", "network")])
    assert set(ip_fw) == {"GDPR/CCPA", "Internal Network"}

    # Deduplication and deterministic ordering
    multi = [
        _make_entity("AWS_ACCESS_KEY_ID", "secret"),
        _make_entity("AWS_SECRET_ACCESS_KEY", "secret"),
        _make_entity("CREDIT_CARD", "pii"),
        _make_entity("MRN", "pii"),
        _make_entity("IPV4", "network"),
    ]
    fw_multi = frameworks_for_entities(multi)
    assert len(fw_multi) == len(set(fw_multi))
    assert set(fw_multi) == {"PCI-DSS", "HIPAA", "GDPR/CCPA", "Cloud IAM", "Internal Network"}
    assert compute_risk(multi, 200).compliance_frameworks == fw_multi

    # CUSTOM_* fallback by category
    assert frameworks_for_entities([_make_entity("CUSTOM_CORP_KEY", "secret")]) == ["Cloud IAM"]
    assert frameworks_for_entities([_make_entity("CUSTOM_AUTH_TOK", "credential")]) == ["Cloud IAM"]
    assert frameworks_for_entities([_make_entity("CUSTOM_EMP_ID", "pii")]) == ["GDPR/CCPA"]
    assert frameworks_for_entities([_make_entity("CUSTOM_VPC_ID", "network")]) == ["Internal Network"]


def test_api_sanitize_includes_compliance_frameworks(client) -> None:
    aws_resp = client.post(
        "/api/sanitize",
        json={"text": SAMPLES_BY_ID["aws_config"]["text"], "mode": "developer"},
    )
    assert aws_resp.status_code == 200
    aws_fw = set(aws_resp.json()["risk"]["compliance_frameworks"])
    assert {"Cloud IAM", "Internal Network", "GDPR/CCPA"}.issubset(aws_fw)

    patient_resp = client.post(
        "/api/sanitize",
        json={"text": SAMPLES_BY_ID["patient_record"]["text"], "mode": "enterprise"},
    )
    assert patient_resp.status_code == 200
    patient_fw = set(patient_resp.json()["risk"]["compliance_frameworks"])
    assert {"PCI-DSS", "HIPAA", "GDPR/CCPA"}.issubset(patient_fw)


def test_audit_export_json_and_markdown_zero_leak(client) -> None:
    session_id = "wave2-export-session"

    aws_res = client.post(
        "/api/analyze",
        json={
            "text": SAMPLES_BY_ID["aws_config"]["text"],
            "mode": "developer",
            "task": "fix_code",
            "session_id": session_id,
        },
    )
    assert aws_res.status_code == 200

    patient_res = client.post(
        "/api/analyze",
        json={
            "text": SAMPLES_BY_ID["patient_record"]["text"],
            "mode": "enterprise",
            "task": "review",
            "session_id": session_id,
        },
    )
    assert patient_res.status_code == 200

    forbidden_substrings = (
        "AKIA4T7Q2LMN7XZP3R6W",
        "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
        "AIzaSyD-4Xk9mQ2vT7pL0rB8nW3cY6hJ1sK5eZ8",
        "Sup3rS3cret!2024",
        "Ld9xQ2pR7",
        "r3d1sP4ss",
        "xoxb-2847193756",
        "ghp_9fK2mQ7xT4bL1nR8vW3cY6hJ0sP5eZ2dU4aF7",
        "sk_live_51NxAbCdEfGhIjKlMnOpQrStUvWxYz0123456789",
        "Margaret Ellison-Hargrove",
        "MRN-4471982",
        "margaret.hargrove68@gmail.com",
        "527-84-1936",
        "4321 8765 2109",
        "ABMPE4471K",
        "8842190573",
        "4111 1111 1111 1111",
    )

    # JSON export scoped to session_id
    json_resp = client.get(f"/api/audit/export?session_id={session_id}&format=json")
    assert json_resp.status_code == 200
    body = json_resp.json()
    assert body["session_id"] == session_id
    assert isinstance(body["generated_at"], str) and len(body["generated_at"]) > 0
    assert body["total_events"] == len(body["rows"])
    assert body["total_events"] >= 20
    assert body["zero_leak_attestation"] == (
        "Metadata-only export; zero raw secrets stored or transmitted."
    )
    assert body["entity_counts"]["AWS_ACCESS_KEY_ID"] >= 1
    assert body["entity_counts"]["CREDIT_CARD"] >= 1
    for fw in ("Cloud IAM", "PCI-DSS", "HIPAA", "GDPR/CCPA"):
        assert body["compliance_frameworks"][fw] >= 1
    assert body["vault_stats"]["entries"] >= 1
    assert "ttl_remaining" in body["vault_stats"]

    raw_json = json.dumps(body)
    for secret in forbidden_substrings:
        assert secret not in raw_json

    # Markdown export scoped to session_id
    md_resp = client.get(f"/api/audit/export?session_id={session_id}&format=markdown")
    assert md_resp.status_code == 200
    assert md_resp.headers["content-type"].startswith("text/markdown")
    assert (
        md_resp.headers["content-disposition"]
        == 'attachment; filename="promptvault-compliance-certificate.md"'
    )
    md_text = md_resp.text
    assert "Zero Real Bytes Leaked" in md_text
    assert "Cloud IAM" in md_text
    assert "PCI-DSS" in md_text
    assert "HIPAA" in md_text
    assert "|" in md_text
    for secret in forbidden_substrings:
        assert secret not in md_text

    # Global export (no session_id)
    global_resp = client.get("/api/audit/export?format=json")
    assert global_resp.status_code == 200
    gbody = global_resp.json()
    assert gbody["session_id"] is None
    assert "sessions" in gbody["vault_stats"]
    assert "placeholders" in gbody["vault_stats"]

    # Empty / unknown session export still succeeds cleanly
    empty_resp = client.get("/api/audit/export?session_id=no-such-session-999&format=json")
    assert empty_resp.status_code == 200
    assert empty_resp.json()["total_events"] == 0
    assert empty_resp.json()["rows"] == []


def test_selftest_endpoint_runs_8_probes_without_polluting_stores(client) -> None:
    from app.schemas import SelfTestResponse

    before_rows, before_total = audit_store.to_list(limit=500)
    before_vault = vault_store.global_stats()

    resp = client.post("/api/selftest")
    assert resp.status_code == 200

    parsed = SelfTestResponse.model_validate(resp.json())
    assert parsed.total == 8
    assert parsed.passed == 8
    assert len(parsed.probes) == 8
    assert 0 <= parsed.duration_ms < 5000

    expected_ids = {
        "leakguard_raw",
        "leakguard_url_encoded",
        "leakguard_base64",
        "overlap_db_uri",
        "anthropic_vs_openai",
        "luhn_verhoeff_reject",
        "env_ref_exclusion",
        "shadow_twin_roundtrip",
    }
    assert {p.id for p in parsed.probes} == expected_ids

    for probe in parsed.probes:
        assert probe.passed is True, f"Probe {probe.id} failed: {probe.detail}"
        assert probe.latency_ms >= 0
        assert probe.name.strip() != ""
        assert probe.detail.strip() != ""

    # Confirm zero pollution of audit_store and vault_store
    after_rows, after_total = audit_store.to_list(limit=500)
    after_vault = vault_store.global_stats()
    assert after_total == before_total
    assert after_rows == before_rows
    assert after_vault == before_vault

    # Confirm no probe secret material appears in serialized self-test response
    dumped = resp.text
    for marker in ("postgres://", "sk-ant-", "4111111111111112"):
        assert marker not in dumped
