"""Unit tests for pure validators in app.privacy.validators."""

from __future__ import annotations

from app.privacy.validators import (
    digits_only,
    ipv4_ok,
    is_env_reference,
    luhn_ok,
    ssn_ok,
    verhoeff_ok,
)


def test_luhn_ok() -> None:
    assert luhn_ok("4111111111111111") is True
    assert luhn_ok("4111111111111112") is False
    assert luhn_ok("123456789012") is False
    assert luhn_ok("411111111111111a") is False


def test_verhoeff_ok() -> None:
    # Build a Verhoeff-valid 12-digit number and verify flip fails
    base = "23412341234"
    found = [d for d in "0123456789" if verhoeff_ok(base + d)]
    assert len(found) == 1
    valid_num = base + found[0]
    assert verhoeff_ok(valid_num) is True
    wrong_digit = str((int(found[0]) + 1) % 10)
    assert verhoeff_ok(base + wrong_digit) is False
    assert verhoeff_ok("") is False


def test_ipv4_ok() -> None:
    assert ipv4_ok("10.42.7.19") is True
    assert ipv4_ok("192.168.1.255") is True
    assert ipv4_ok("256.1.1.1") is False
    assert ipv4_ok("10.01.2.3") is False
    assert ipv4_ok("0.0.0.0") is False
    assert ipv4_ok("127.0.0.1") is False
    assert ipv4_ok("255.255.255.255") is False


def test_ssn_ok() -> None:
    assert ssn_ok("527-84-1936") is True
    assert ssn_ok("000-12-3456") is False
    assert ssn_ok("666-12-3456") is False
    assert ssn_ok("912-12-3456") is False
    assert ssn_ok("123-00-4567") is False
    assert ssn_ok("123-45-0000") is False


def test_is_env_reference_and_digits_only() -> None:
    assert digits_only("+1 (630) 555-0142") == "16305550142"
    assert is_env_reference('os.getenv("X")') is True
    assert is_env_reference("process.env.X") is True
    assert is_env_reference("${DB_PASS}") is True
    assert is_env_reference("YOUR_API_KEY") is True
    assert is_env_reference("Sup3rS3cret") is False
