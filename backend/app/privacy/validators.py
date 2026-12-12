"""Pure deterministic validators for candidate secret and PII spans."""

from __future__ import annotations

_D = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
    [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
    [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
    [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
    [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
    [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
    [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
    [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
    [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
]

_P = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
    [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
    [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
    [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
    [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
    [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
    [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
]

_ENV_PREFIXES = (
    "os.",
    "os.getenv",
    "getenv",
    "process.env",
    "env(",
    "$",
    "${",
    "{{",
    "<%",
    "sys.env",
    "system.getenv",
    "none",
    "null",
    "undefined",
    "*****",
    "***",
    "xxx",
    "changeme",
    "your_",
    "replace_",
)

_EXCLUDED_IPS = frozenset({"0.0.0.0", "127.0.0.1", "255.255.255.255"})


def digits_only(s: str) -> str:
    """Return only ASCII digit characters from s."""
    return "".join(ch for ch in s if "0" <= ch <= "9")


def luhn_ok(digits: str) -> bool:
    """Validate payment card digit string using Luhn checksum (13-19 digits)."""
    if not digits.isascii() or not digits.isdigit():
        return False
    if len(digits) < 13 or len(digits) > 19:
        return False

    total = 0
    for idx, ch in enumerate(reversed(digits)):
        num = ord(ch) - 48
        if idx % 2 == 1:
            num *= 2
            if num > 9:
                num -= 9
        total += num
    return total % 10 == 0


def verhoeff_ok(digits: str) -> bool:
    """Validate numeric string (e.g. unspaced Aadhaar) using Verhoeff checksum."""
    if not digits or not digits.isascii() or not digits.isdigit():
        return False
    c = 0
    for i, ch in enumerate(reversed(digits)):
        c = _D[c][_P[i % 8][ord(ch) - 48]]
    return c == 0


def ipv4_ok(s: str) -> bool:
    """Validate dotted IPv4 address octets (0-255) excluding loopbacks/broadcasts."""
    parts = s.split(".")
    if len(parts) != 4:
        return False
    for part in parts:
        if not part or not part.isascii() or not part.isdigit():
            return False
        if len(part) > 1 and part.startswith("0"):
            return False
        val = int(part)
        if val < 0 or val > 255:
            return False
    return s not in _EXCLUDED_IPS


def ssn_ok(s: str) -> bool:
    """Validate US SSN area/group/serial exclusions."""
    digits = digits_only(s)
    if len(digits) != 9:
        return False
    area = digits[:3]
    group = digits[3:5]
    serial = digits[5:]
    if area in ("000", "666") or area.startswith("9"):
        return False
    if group == "00" or serial == "0000":
        return False
    return True


def is_env_reference(v: str) -> bool:
    """Return True when value looks like a code/env placeholder rather than a secret."""
    cleaned = v.strip().strip("'\"")
    if not cleaned:
        return True
    lowered = cleaned.lower()
    if lowered == "x":
        return True
    if len(set(lowered)) == 1 and lowered[0] in ("*", "x"):
        return True
    return lowered.startswith(_ENV_PREFIXES)
