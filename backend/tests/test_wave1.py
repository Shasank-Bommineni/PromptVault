"""Wave 1 tests: custom policy rules engine, risk weights, and POST /api/rehydrate."""

from __future__ import annotations

import json

import pytest

from app.config import settings
from app.privacy.detectors import compile_custom_rules
from app.privacy.engine import mask
from app.privacy.leakguard import LeakGuardError, assert_no_leak
from app.privacy.rehydrate import rehydrate
from app.privacy.risk import compute_risk
from app.schemas import CustomRuleIn, RehydrateRequest, RehydrateResponse


def test_custom_rule_tag_mode_and_risk_scoring() -> None:
    rule = CustomRuleIn(
        name="corp_key",
        pattern=r"corp_sec_[A-Za-z0-9]{8,}",
        category="secret",
        weight=35,
    )
    text = "token=corp_sec_AbCd1234Ef and repeat=corp_sec_AbCd1234Ef"
    res = mask(text, mode="developer", masking_mode="TAG_MODE", custom_rules=[rule])

    assert "corp_sec_AbCd1234Ef" not in res.text
    assert res.text == "token=[[CUSTOM_CORP_KEY_1]] and repeat=[[CUSTOM_CORP_KEY_1]]"
    assert res.mapping == {"[[CUSTOM_CORP_KEY_1]]": "corp_sec_AbCd1234Ef"}
    assert len(res.entities) == 2
    for ent in res.entities:
        assert ent.entity_type == "CUSTOM_CORP_KEY"
        assert ent.detector == "custom_rule"
        assert ent.category == "secret"

    risk_custom = compute_risk(
        res.entities, len(text), custom_weights={"CUSTOM_CORP_KEY": 35}
    )
    assert risk_custom.score == 70
    assert risk_custom.band == "HIGH"
    assert risk_custom.counts == {"CUSTOM_CORP_KEY": 2}

    risk_default = compute_risk([res.entities[0]], len(text))
    assert risk_default.score == 25
    assert risk_default.band == "MEDIUM"


def test_custom_rule_shadow_twin_leak_guard_and_rehydrate() -> None:
    rule = CustomRuleIn(
        name="INTERNAL_TOKEN",
        pattern=r"itok_[A-Za-z0-9]{10}",
        category="credential",
        weight=30,
    )
    text = "auth=itok_9xKp2mQ7vR"
    res = mask(text, mode="developer", masking_mode="SHADOW_TWIN", custom_rules=[rule])

    assert "itok_9xKp2mQ7vR" not in res.text
    assert "sk-shadow-canary-" in res.text
    assert len(res.mapping) == 1
    decoy = next(iter(res.mapping))
    assert res.mapping[decoy] == "itok_9xKp2mQ7vR"

    clean_payload = {"contents": [{"parts": [{"text": res.text}]}]}
    lg = assert_no_leak(clean_payload, res.mapping)
    assert lg.passed is True

    with pytest.raises(LeakGuardError):
        assert_no_leak({"text": "leaked itok_9xKp2mQ7vR"}, res.mapping)

    restored, info = rehydrate(f"Use header {decoy}", res.mapping)
    assert restored == "Use header itok_9xKp2mQ7vR"
    assert info.replaced == 1
    assert info.unresolved == []


def test_custom_rule_priority_ordering() -> None:
    rule = CustomRuleIn(
        name="SPECIAL_SECRET",
        pattern=r"my_special_secret_12345",
        category="secret",
        weight=30,
    )
    text = (
        "password=my_special_secret_12345\n"
        "-----BEGIN RSA PRIVATE KEY-----\n"
        "my_special_secret_12345\n"
        "-----END RSA PRIVATE KEY-----"
    )
    res = mask(text, mode="developer", custom_rules=[rule])
    types = [e.entity_type for e in res.entities]
    assert types == ["CUSTOM_SPECIAL_SECRET", "PRIVATE_KEY"]


def test_custom_rule_validation_unit_errors() -> None:
    too_many = [
        CustomRuleIn(name=f"RULE_{i}", pattern=rf"tok{i}_[0-9]{{4}}")
        for i in range(11)
    ]
    with pytest.raises(ValueError):
        compile_custom_rules(too_many)

    bad_names = ["", "   ", "A", "1ABC", "BAD-NAME", "BAD NAME", "A" * 33]
    for bad in bad_names:
        with pytest.raises(ValueError):
            compile_custom_rules([CustomRuleIn(name=bad, pattern=r"tok_[0-9]{4}")])

    bad_patterns = ["", "   ", "a" * 201, "[unclosed", ".*", "a*", "^$", "(?:foo)?"]
    for pat in bad_patterns:
        with pytest.raises(ValueError):
            compile_custom_rules([CustomRuleIn(name="VALID_NAME", pattern=pat)])


def test_api_sanitize_and_analyze_with_custom_rules(client) -> None:
    payload = {
        "text": "tenant_key=corp_sec_Zz99Yy88Xx",
        "mode": "developer",
        "masking_mode": "TAG_MODE",
        "custom_rules": [
            {
                "name": "CORP_SECRET",
                "pattern": r"corp_sec_[A-Za-z0-9]{8,}",
                "category": "credential",
                "weight": 40,
            }
        ],
    }

    san = client.post("/api/sanitize", json=payload)
    assert san.status_code == 200
    sbody = san.json()
    assert "[[CUSTOM_CORP_SECRET_1]]" in sbody["sanitized_text"]
    assert "corp_sec_Zz99Yy88Xx" not in sbody["sanitized_text"]
    assert sbody["risk"]["score"] == 40
    assert sbody["risk"]["band"] == "MEDIUM"
    assert sbody["entities"][0]["entity_type"] == "CUSTOM_CORP_SECRET"
    assert sbody["entities"][0]["detector"] == "custom_rule"
    assert sbody["entities"][0]["category"] == "credential"
    assert sbody["leak_guard"]["passed"] is True

    ana_payload = {
        **payload,
        "task": "review",
        "session_id": "wave1-custom-session",
    }
    ana = client.post("/api/analyze", json=ana_payload)
    assert ana.status_code == 200
    abody = ana.json()
    assert "corp_sec_Zz99Yy88Xx" not in abody["raw_response_text"]
    assert "[[CUSTOM_CORP_SECRET_1]]" in abody["raw_response_text"]
    assert "corp_sec_Zz99Yy88Xx" in abody["restored_response_text"]
    assert abody["rehydration"]["replaced"] >= 1
    audit_dump = json.dumps(abody["audit"])
    assert "CUSTOM_CORP_SECRET" in audit_dump
    assert "corp_sec_Zz99Yy88Xx" not in audit_dump


@pytest.mark.parametrize("endpoint", ["/api/sanitize", "/api/analyze"])
def test_api_invalid_custom_rules_return_422(client, endpoint: str) -> None:
    too_many = [
        {"name": f"RULE_{i}", "pattern": rf"tok{i}_[0-9]{{4}}"}
        for i in range(11)
    ]
    bad_cases = [
        too_many,
        [{"name": "bad-name", "pattern": r"tok_[0-9]{4}"}],
        [{"name": "1BAD", "pattern": r"tok_[0-9]{4}"}],
        [{"name": "GOOD_NAME", "pattern": ""}],
        [{"name": "GOOD_NAME", "pattern": "x" * 201}],
        [{"name": "GOOD_NAME", "pattern": "[unclosed"}],
        [{"name": "GOOD_NAME", "pattern": ".*"}],
        [{"name": "GOOD_NAME", "pattern": "^$"}],
    ]

    for rules in bad_cases:
        body: dict = {"text": "hello world", "mode": "developer", "custom_rules": rules}
        if endpoint == "/api/analyze":
            body["task"] = "explain"
        resp = client.post(endpoint, json=body)
        assert resp.status_code == 422
        assert resp.json()["error"]["code"] == "INVALID_CUSTOM_RULE"


def test_api_rehydrate_tag_shadow_unknown_and_purged(client) -> None:
    # Sanity check request/response schemas exist
    _ = RehydrateRequest(text="[[EMAIL_1]]", session_id="s1")

    # 1. TAG_MODE session with built-in + custom rule
    session_tag = "wave1-rehydrate-tag"
    ana_tag = client.post(
        "/api/analyze",
        json={
            "text": "AWS=AKIA4T7Q2LMN7XZP3R6W token=corp_sec_Alpha12345",
            "mode": "developer",
            "task": "explain",
            "session_id": session_tag,
            "masking_mode": "TAG_MODE",
            "custom_rules": [
                {
                    "name": "CORP_KEY",
                    "pattern": r"corp_sec_[A-Za-z0-9]{8,}",
                    "category": "secret",
                    "weight": 30,
                }
            ],
        },
    )
    assert ana_tag.status_code == 200

    rehyd = client.post(
        "/api/rehydrate",
        json={
            "session_id": session_tag,
            "text": "Run with [[AWS_ACCESS_KEY_ID_1]] and [[CUSTOM_CORP_KEY_1]].",
        },
    )
    assert rehyd.status_code == 200
    rbody = RehydrateResponse(**rehyd.json())
    assert rbody.session_id == session_tag
    assert rbody.restored_text == "Run with AKIA4T7Q2LMN7XZP3R6W and corp_sec_Alpha12345."
    assert rbody.rehydration.replaced == 2
    assert rbody.rehydration.unresolved == []

    # 2. SHADOW_TWIN session
    session_shadow = "wave1-rehydrate-shadow"
    ana_shadow = client.post(
        "/api/analyze",
        json={
            "text": "token=corp_sec_Shadow9876",
            "mode": "developer",
            "task": "explain",
            "session_id": session_shadow,
            "masking_mode": "SHADOW_TWIN",
            "custom_rules": [
                {
                    "name": "CORP_KEY",
                    "pattern": r"corp_sec_[A-Za-z0-9]{8,}",
                    "category": "secret",
                    "weight": 30,
                }
            ],
        },
    )
    assert ana_shadow.status_code == 200
    decoy = ana_shadow.json()["entities"][0]["placeholder"]
    assert "sk-shadow-canary-" in decoy

    rehyd_shadow = client.post(
        "/api/rehydrate",
        json={
            "session_id": session_shadow,
            "text": f"export CORP_TOKEN={decoy}",
        },
    )
    assert rehyd_shadow.status_code == 200
    s_data = rehyd_shadow.json()
    assert s_data["restored_text"] == "export CORP_TOKEN=corp_sec_Shadow9876"
    assert s_data["rehydration"]["replaced"] == 1

    # 3. Unknown session_id returns replaced == 0 gracefully
    rehyd_unknown = client.post(
        "/api/rehydrate",
        json={
            "session_id": "non-existent-session-xyz",
            "text": "Keep [[CUSTOM_CORP_KEY_1]] intact.",
        },
    )
    assert rehyd_unknown.status_code == 200
    u_data = rehyd_unknown.json()
    assert u_data["restored_text"] == "Keep [[CUSTOM_CORP_KEY_1]] intact."
    assert u_data["rehydration"]["replaced"] == 0

    # 4. Purged session_id returns replaced == 0 gracefully
    purge = client.post("/api/vault/purge", json={"session_id": session_tag})
    assert purge.status_code == 200
    rehyd_purged = client.post(
        "/api/rehydrate",
        json={
            "session_id": session_tag,
            "text": "Run with [[AWS_ACCESS_KEY_ID_1]].",
        },
    )
    assert rehyd_purged.status_code == 200
    assert rehyd_purged.json()["rehydration"]["replaced"] == 0

    # 5. Text validation on /api/rehydrate
    empty_rehyd = client.post(
        "/api/rehydrate",
        json={"session_id": session_shadow, "text": "   "},
    )
    assert empty_rehyd.status_code == 422
    assert empty_rehyd.json()["error"]["code"] == "EMPTY_TEXT"

    huge_rehyd = client.post(
        "/api/rehydrate",
        json={"session_id": session_shadow, "text": "A" * (settings.max_input_chars + 1)},
    )
    assert huge_rehyd.status_code == 422
    assert huge_rehyd.json()["error"]["code"] == "TEXT_TOO_LARGE"


def test_custom_rule_pii_and_network_shadow_decoys() -> None:
    rules = [
        CustomRuleIn(name="EMP_BADGE", pattern=r"EMP-\d{5}", category="pii", weight=18),
        CustomRuleIn(name="VPC_ID", pattern=r"vpc-[a-z0-9]{8}", category="network", weight=15),
    ]
    text = "owner=EMP-48291 subnet=vpc-1234abcd"
    res = mask(text, mode="developer", masking_mode="SHADOW_TWIN", custom_rules=rules)

    assert "EMP-48291" not in res.text
    assert "vpc-1234abcd" not in res.text
    assert "canary-pii-" in res.text
    assert "10.255." in res.text

    restored, info = rehydrate(res.text, res.mapping)
    assert restored == text
    assert info.replaced == 2


def test_sanitize_store_vault_extension_flow(client) -> None:
    session_ext = "ext-session-01"
    san = client.post(
        "/api/sanitize",
        json={
            "text": "AWS_ACCESS_KEY_ID=AKIA4T7Q2LMN7XZP3R6W",
            "mode": "developer",
            "masking_mode": "SHADOW_TWIN",
            "session_id": session_ext,
            "store_vault": True,
        },
    )
    assert san.status_code == 200
    decoy = san.json()["entities"][0]["placeholder"]

    rehyd = client.post(
        "/api/rehydrate",
        json={"session_id": session_ext, "text": f"Rotate {decoy} immediately."},
    )
    assert rehyd.status_code == 200
    assert rehyd.json()["restored_text"] == "Rotate AKIA4T7Q2LMN7XZP3R6W immediately."
    assert rehyd.json()["rehydration"]["replaced"] == 1


