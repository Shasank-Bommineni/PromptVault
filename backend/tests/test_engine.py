"""Unit tests for deterministic masking, overlap resolution, and Shadow Twin."""

from __future__ import annotations

from app.privacy.engine import mask


def test_mask_properties_determinism_and_reuse() -> None:
    sample = (
        "email1=alice@example.com\n"
        "email2=bob@example.com\n"
        "repeat=alice@example.com\n"
        "key=AKIA4T7Q2LMN7XZP3R6W\n"
    )
    res1 = mask(sample, mode="developer")
    res2 = mask(sample, mode="developer")
    assert res1.text == res2.text
    assert len(res1.entities) == 4
    assert len(res1.mapping) == 3

    for placeholder, raw_val in res1.mapping.items():
        assert placeholder in res1.text
        assert raw_val not in res1.text

    email_placeholders = [e.placeholder for e in res1.entities if e.entity_type == "EMAIL"]
    assert email_placeholders[0] == "[[EMAIL_1]]"
    assert email_placeholders[1] == "[[EMAIL_2]]"
    assert email_placeholders[2] == "[[EMAIL_1]]"


def test_overlap_resolution_db_uri_and_private_key() -> None:
    text = (
        "url=postgresql://admin:Sup3rS3cret!@10.42.7.19:5432/db\n"
        "-----BEGIN RSA PRIVATE KEY-----\n"
        "password=InnerSecret123\n"
        "-----END RSA PRIVATE KEY-----\n"
    )
    res = mask(text, mode="developer")
    types = [e.entity_type for e in res.entities]
    assert types == ["DB_URI_POSTGRES", "PRIVATE_KEY"]
    assert "Sup3rS3cret!" not in res.text
    assert "10.42.7.19" not in res.text
    assert "InnerSecret123" not in res.text


def test_reserved_placeholder_collision_avoidance() -> None:
    text = "keep [[EMAIL_1]] literal and mask user@corp.io"
    res = mask(text, mode="developer")
    assert "INPUT_CONTAINS_PLACEHOLDER_SYNTAX" in res.warnings
    assert "[[EMAIL_1]]" in res.text
    assert "[[EMAIL_2]]" in res.text
    assert "user@corp.io" not in res.text
    assert res.mapping == {"[[EMAIL_2]]": "user@corp.io"}


def test_shadow_twin_mode_decoys_non_colliding() -> None:
    text = (
        "AWS_ACCESS_KEY_ID=AKIA4T7Q2LMN7XZP3R6W\n"
        "OPENAI=sk-proj-4fT9mQ2xL7bR1nW8cY3hJ6sP0eZ5dK2vU4aF7gH1jM9\n"
        "STRIPE=sk_live_51NxAbCdEfGhIjKlMnOpQrStUvWxYz0123456789\n"
        "EMAIL=dev@corp.io\n"
        "REPEAT=dev@corp.io\n"
    )
    res = mask(text, mode="developer", masking_mode="SHADOW_TWIN")
    assert res.masking_mode == "SHADOW_TWIN"
    assert len(res.entities) == 5
    assert len(res.mapping) == 4
    assert "AKIA99SHADOW" in res.text
    assert "shadow-mock.test" in res.text
    for decoy, secret in res.mapping.items():
        assert decoy in res.text
        assert secret not in res.text
