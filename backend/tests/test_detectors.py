"""Unit tests for entity detectors across developer and enterprise modes."""

from __future__ import annotations

from app.privacy.detectors import detect_candidates
from app.privacy.engine import mask
from app.samples import SAMPLES_BY_ID


def test_patient_record_modes() -> None:
    text = SAMPLES_BY_ID["patient_record"]["text"]
    ent_res = mask(text, mode="enterprise")
    ent_types = {e.entity_type for e in ent_res.entities}
    assert len(ent_types) >= 10
    for expected in (
        "NAME",
        "MRN",
        "DATE_OF_BIRTH",
        "ADDRESS",
        "PHONE",
        "EMAIL",
        "SSN",
        "AADHAAR",
        "PAN_CARD",
        "CREDIT_CARD",
        "ACCOUNT_NUMBER",
    ):
        assert expected in ent_types

    dev_res = mask(text, mode="developer")
    dev_types = {e.entity_type for e in dev_res.entities}
    for contextual in ("NAME", "ADDRESS", "DATE_OF_BIRTH", "MRN", "ACCOUNT_NUMBER"):
        assert contextual not in dev_types


def test_aws_sample_detectors() -> None:
    text = SAMPLES_BY_ID["aws_config"]["text"]
    res = mask(text, mode="developer")
    types = {e.entity_type for e in res.entities}
    assert len(types) >= 11
    for expected in (
        "AWS_ACCESS_KEY_ID",
        "AWS_SECRET_ACCESS_KEY",
        "GCP_API_KEY",
        "DB_URI_POSTGRES",
        "DB_URI_MONGO",
        "DB_URI_REDIS",
        "JWT",
        "SLACK_TOKEN",
        "GITHUB_TOKEN",
        "STRIPE_KEY",
        "IPV4",
    ):
        assert expected in types


def test_detector_positive_and_negative_cases() -> None:
    # Positive / negative pairs across key families
    pem = "-----BEGIN RSA PRIVATE KEY-----\nMIIBOgIBAAJBALe\n-----END RSA PRIVATE KEY-----"
    assert any(c.entity_type == "PRIVATE_KEY" for c in detect_candidates(pem, "developer"))
    assert not any(c.entity_type == "PRIVATE_KEY" for c in detect_candidates("BEGIN PUBLIC KEY", "developer"))

    assert any(
        c.entity_type == "ANTHROPIC_API_KEY"
        for c in detect_candidates("key=sk-ant-api03-abcdefghijklmnopqrstuvwxyz12", "developer")
    )
    assert not any(
        c.entity_type == "OPENAI_API_KEY"
        for c in detect_candidates("key=sk-ant-api03-abcdefghijklmnopqrstuvwxyz12", "developer")
    )

    assert any(
        c.entity_type == "OPENAI_API_KEY"
        for c in detect_candidates("key=sk-proj-abcdefghijklmnopqrstuvwxyz1234", "developer")
    )
    assert any(
        c.entity_type == "STRIPE_KEY"
        for c in detect_candidates("stripe=sk_live_abcdefghijklmnopqrstuvwx", "developer")
    )
    assert any(
        c.entity_type == "GITHUB_TOKEN"
        for c in detect_candidates("tok=ghp_1234567890abcdefghijklmnopqrstuvwxyz", "developer")
    )
    assert any(
        c.entity_type == "BEARER_TOKEN"
        for c in detect_candidates("Authorization: Bearer abcdef1234567890abcdef", "developer")
    )
    assert not any(
        c.entity_type == "PASSWORD"
        for c in detect_candidates('password = os.getenv("DB_PASS")', "developer")
    )
    assert any(
        c.entity_type == "PASSWORD"
        for c in detect_candidates("password=Sup3rSecret99", "developer")
    )
    assert any(
        c.entity_type == "DB_URI_MYSQL"
        for c in detect_candidates("mysql://user:pass@db.internal:3306/app", "developer")
    )
    assert any(
        c.entity_type == "DB_URI_AMQP"
        for c in detect_candidates("amqps://mq:secret@rabbit.internal:5671/vhost", "developer")
    )
    assert any(
        c.entity_type == "DB_URI_MSSQL"
        for c in detect_candidates("sqlserver://sa:StrongPass1@sql.internal:1433/db", "developer")
    )
    assert any(
        c.entity_type == "DB_URI_COCKROACH"
        for c in detect_candidates("cockroachdb://root:pw@crdb.internal:26257/bank", "developer")
    )
    assert not any(
        c.entity_type == "NAME"
        for c in detect_candidates("Patient Name: Unknown", "enterprise")
    )
    assert not any(
        c.entity_type == "ADDRESS"
        for c in detect_candidates("Address: https://example.com/home", "enterprise")
    )
