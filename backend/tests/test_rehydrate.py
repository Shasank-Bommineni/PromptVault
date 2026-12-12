"""Unit tests for tolerant single-pass re-hydration."""

from __future__ import annotations

from app.privacy.rehydrate import rehydrate


def test_rehydrate_tolerance_ladder() -> None:
    mapping = {
        "[[EMAIL_1]]": "alice@corp.io",
        "[[AWS_ACCESS_KEY_ID_1]]": "AKIA4T7Q2LMN7XZP3R6W",
    }
    text = (
        "Exact: [[EMAIL_1]]\n"
        "Spaces: [[ EMAIL_1 ]]\n"
        "Single: [EMAIL_1]\n"
        "Bare: email_1\n"
        "Double: [[AWS_ACCESS_KEY_ID_1]] and [[AWS_ACCESS_KEY_ID_1]]\n"
        "Unknown: [[DB_URI_POSTGRES_9]]"
    )
    restored, info = rehydrate(text, mapping)
    assert info.replaced == 6
    assert info.unresolved == ["[[DB_URI_POSTGRES_9]]"]
    assert "UNRESOLVED_PLACEHOLDER" in info.warnings
    assert restored.count("alice@corp.io") == 4
    assert restored.count("AKIA4T7Q2LMN7XZP3R6W") == 2
    assert "[[DB_URI_POSTGRES_9]]" in restored


def test_rehydrate_no_double_substitution_and_shadow_twin() -> None:
    # Even if a secret literally contains another placeholder or decoy, never re-scan output.
    mapping = {
        "[[EMAIL_1]]": "user+[[JWT_1]]@corp.io",
        "[[JWT_1]]": "SHOULD_NOT_EXPAND",
    }
    restored, info = rehydrate("Contact [[EMAIL_1]]", mapping)
    assert restored == "Contact user+[[JWT_1]]@corp.io"
    assert info.replaced == 1

    decoy_map = {
        "AKIA99SHADOW0001FAKE": "AKIA4T7Q2LMN7XZP3R6W",
        "canary.user.2@shadow-mock.test": "dev@corp.io",
    }
    restored2, info2 = rehydrate(
        "Use AKIA99SHADOW0001FAKE and mail canary.user.2@shadow-mock.test",
        decoy_map,
    )
    assert restored2 == "Use AKIA4T7Q2LMN7XZP3R6W and mail dev@corp.io"
    assert info2.replaced == 2
