"""Pure regex and validator-backed entity detectors."""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Callable, Literal, Sequence

from app.privacy.types import ENTITY_SPECS
from app.privacy.validators import (
    digits_only,
    ipv4_ok,
    is_env_reference,
    luhn_ok,
    ssn_ok,
    verhoeff_ok,
)
from app.schemas import CustomRuleIn

_DB_SCHEME_MAP: dict[str, str] = {
    "postgres": "DB_URI_POSTGRES",
    "postgresql": "DB_URI_POSTGRES",
    "cockroachdb": "DB_URI_COCKROACH",
    "mysql": "DB_URI_MYSQL",
    "mariadb": "DB_URI_MYSQL",
    "mongodb": "DB_URI_MONGO",
    "mongodb+srv": "DB_URI_MONGO",
    "redis": "DB_URI_REDIS",
    "rediss": "DB_URI_REDIS",
    "amqp": "DB_URI_AMQP",
    "amqps": "DB_URI_AMQP",
    "mssql": "DB_URI_MSSQL",
    "sqlserver": "DB_URI_MSSQL",
}

_NAME_STOPLIST = frozenset(
    {"name", "full name", "patient", "unknown", "n/a", "na", "none", "redacted"}
)

_STRIPE_GUARD_RE = re.compile(r"\b(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]{16,}\b")
_GITHUB_GUARD_RE = re.compile(r"\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,})\b")
_CUSTOM_RULE_NAME_RE = re.compile(r"[A-Z][A-Z0-9_]{1,31}")
_MAX_CUSTOM_RULES = 10
_MAX_CUSTOM_PATTERN_LEN = 200
_CUSTOM_RULE_PRIORITY = 92


@dataclass(frozen=True)
class CompiledCustomRule:
    """Validated and compiled per-request custom detection rule."""

    name: str
    entity_type: str
    category: str
    weight: int
    compiled: re.Pattern[str]


@dataclass(frozen=True)
class Candidate:
    """Raw candidate span emitted by a detector prior to overlap resolution."""

    start: int
    end: int
    entity_type: str
    priority: int
    detector_key: str
    value: str


@dataclass(frozen=True)
class Detector:
    """Single compiled detection rule."""

    key: str
    detector_id: str
    kind: Literal["whole", "contextual"]
    compiled: re.Pattern[str]
    validator: Callable[[str], bool] | None = None
    is_aadhaar_spaced: bool = False
    is_aadhaar_unspaced: bool = False
    is_openai: bool = False
    is_phone: bool = False
    is_account: bool = False
    is_db_uri: bool = False


def _name_ok(val: str) -> bool:
    return val.strip().lower() not in _NAME_STOPLIST


def _address_ok(val: str) -> bool:
    cleaned = val.strip()
    if not cleaned or cleaned.lower().startswith("http"):
        return False
    return not is_env_reference(cleaned)


def _credit_card_ok(val: str) -> bool:
    return luhn_ok(digits_only(val))


def _non_env_ok(val: str) -> bool:
    return not is_env_reference(val)


DETECTORS: list[Detector] = [
    Detector(
        key="PRIVATE_KEY",
        detector_id="private_key_pem",
        kind="whole",
        compiled=re.compile(
            r"-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY-----"
            r".*?"
            r"-----END (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY-----",
            re.MULTILINE | re.DOTALL,
        ),
    ),
    Detector(
        key="AWS_SECRET_ACCESS_KEY",
        detector_id="aws_secret_access_key",
        kind="contextual",
        compiled=re.compile(
            r"(?i)(?:aws_secret_access_key|aws_secret_key|secret_access_key|aws_secret)"
            r"\s*[:=]\s*['\"]?(?P<val>[A-Za-z0-9/+=]{40})['\"]?",
            re.MULTILINE,
        ),
        validator=_non_env_ok,
    ),
    Detector(
        key="DB_URI_POSTGRES",
        detector_id="db_uri",
        kind="whole",
        compiled=re.compile(
            r"\b(?P<scheme>postgres(?:ql)?|cockroachdb|mysql|mariadb|mongodb(?:\+srv)?|"
            r"redis|rediss|amqp|amqps|mssql|sqlserver)://[^\s\"'<>`]+",
            re.MULTILINE,
        ),
        is_db_uri=True,
    ),
    Detector(
        key="PASSWORD",
        detector_id="password_kv",
        kind="contextual",
        compiled=re.compile(
            r"(?i)\b(?:password|passwd|pwd|db_pass|db_password|passphrase)"
            r"\s*[:=]\s*['\"]?(?P<val>[^\s'\",;]{6,64})['\"]?",
            re.MULTILINE,
        ),
        validator=_non_env_ok,
    ),
    Detector(
        key="BEARER_TOKEN",
        detector_id="bearer_token",
        kind="contextual",
        compiled=re.compile(
            r"(?i)\bbearer\s+(?P<val>[A-Za-z0-9\-._~+/]{16,}={0,2})",
            re.MULTILINE,
        ),
    ),
    Detector(
        key="JWT",
        detector_id="jwt_token",
        kind="whole",
        compiled=re.compile(
            r"\beyJ[A-Za-z0-9_\-]{5,}\.[A-Za-z0-9_\-]{5,}\.[A-Za-z0-9_\-]*",
            re.MULTILINE,
        ),
    ),
    Detector(
        key="ANTHROPIC_API_KEY",
        detector_id="anthropic_api_key",
        kind="whole",
        compiled=re.compile(r"\bsk-ant-[A-Za-z0-9_\-]{20,}\b", re.MULTILINE),
    ),
    Detector(
        key="AWS_ACCESS_KEY_ID",
        detector_id="aws_access_key_id",
        kind="whole",
        compiled=re.compile(
            r"(?<![A-Z0-9])(?:AKIA|ASIA|AGPA|AIDA|AROA|AIPA|ANPA|ANVA|ASCA)[A-Z0-9]{16}(?![A-Z0-9])",
            re.MULTILINE,
        ),
    ),
    Detector(
        key="GCP_API_KEY",
        detector_id="gcp_api_key",
        kind="whole",
        compiled=re.compile(r"\bAIza[0-9A-Za-z_\-]{35}\b", re.MULTILINE),
    ),
    Detector(
        key="OPENAI_API_KEY",
        detector_id="openai_api_key",
        kind="whole",
        compiled=re.compile(
            r"\bsk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_\-]{20,}\b",
            re.MULTILINE,
        ),
        is_openai=True,
    ),
    Detector(
        key="STRIPE_KEY",
        detector_id="stripe_key",
        kind="whole",
        compiled=re.compile(
            r"\b(?:sk|rk|pk)_(?:live|test)_[A-Za-z0-9]{16,}\b",
            re.MULTILINE,
        ),
    ),
    Detector(
        key="GITHUB_TOKEN",
        detector_id="github_token",
        kind="whole",
        compiled=re.compile(
            r"\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,})\b",
            re.MULTILINE,
        ),
    ),
    Detector(
        key="SLACK_TOKEN",
        detector_id="slack_token",
        kind="whole",
        compiled=re.compile(r"\bxox[abprs]-[A-Za-z0-9\-]{10,}\b", re.MULTILINE),
    ),
    Detector(
        key="CREDIT_CARD",
        detector_id="credit_card_luhn",
        kind="whole",
        compiled=re.compile(r"(?<![\d\-])(?:\d[ \-]?){12,18}\d(?![\d\-])", re.MULTILINE),
        validator=_credit_card_ok,
    ),
    Detector(
        key="SSN",
        detector_id="us_ssn",
        kind="whole",
        compiled=re.compile(r"(?<!\d)\d{3}-\d{2}-\d{4}(?!\d)", re.MULTILINE),
        validator=ssn_ok,
    ),
    Detector(
        key="AADHAAR",
        detector_id="aadhaar_spaced",
        kind="whole",
        compiled=re.compile(r"(?<!\d)[2-9]\d{3}[ ]\d{4}[ ]\d{4}(?!\d)", re.MULTILINE),
        is_aadhaar_spaced=True,
    ),
    Detector(
        key="AADHAAR",
        detector_id="aadhaar_unspaced",
        kind="whole",
        compiled=re.compile(r"(?<!\d)[2-9]\d{11}(?!\d)", re.MULTILINE),
        validator=verhoeff_ok,
        is_aadhaar_unspaced=True,
    ),
    Detector(
        key="PAN_CARD",
        detector_id="india_pan",
        kind="whole",
        compiled=re.compile(r"(?<![A-Z0-9])[A-Z]{5}\d{4}[A-Z](?![A-Z0-9])", re.MULTILINE),
    ),
    Detector(
        key="EMAIL",
        detector_id="email_address",
        kind="whole",
        compiled=re.compile(
            r"(?<![A-Za-z0-9._%+\-])[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}(?![A-Za-z0-9\-])",
            re.MULTILINE,
        ),
    ),
    Detector(
        key="PHONE",
        detector_id="phone_intl",
        kind="whole",
        compiled=re.compile(
            r"(?<!\d)\+\d{1,3}[\s.\-]?\(?\d{1,4}\)?[\s.\-]?\d{3,4}[\s.\-]?\d{3,4}(?!\d)",
            re.MULTILINE,
        ),
        is_phone=True,
    ),
    Detector(
        key="PHONE",
        detector_id="phone_us",
        kind="whole",
        compiled=re.compile(
            r"(?<!\d)\(?\d{3}\)?[\s.\-]\d{3}[\s.\-]\d{4}(?!\d)",
            re.MULTILINE,
        ),
        is_phone=True,
    ),
    Detector(
        key="IPV4",
        detector_id="ipv4_address",
        kind="whole",
        compiled=re.compile(r"(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.])", re.MULTILINE),
        validator=ipv4_ok,
    ),
    Detector(
        key="ACCOUNT_NUMBER",
        detector_id="account_number",
        kind="contextual",
        compiled=re.compile(
            r"(?i)\b(?:account|acct)\s*(?:number|no\.?|#)?\s*[:#=]?\s*(?P<val>\d{6,17})\b",
            re.MULTILINE,
        ),
        is_account=True,
    ),
    Detector(
        key="MRN",
        detector_id="medical_record_number",
        kind="contextual",
        compiled=re.compile(
            r"(?i)\b(?:mrn|medical\s*record\s*(?:number|no\.?)|patient\s*id)\s*[:#=]?\s*(?P<val>[A-Z0-9\-]{4,20})\b",
            re.MULTILINE,
        ),
    ),
    Detector(
        key="NAME",
        detector_id="person_name_qualified",
        kind="contextual",
        compiled=re.compile(
            r"(?i:\b(?:patient|client|customer|employee|member|account\s*holder|full|first|last)\s+name)"
            r"\s*[:=][ \t]*(?P<val>[A-Z][A-Za-z'.\-]+(?:[ \t]+[A-Z][A-Za-z'.\-]+){0,3})",
            re.MULTILINE,
        ),
        validator=_name_ok,
    ),
    Detector(
        key="NAME",
        detector_id="person_name_plain",
        kind="contextual",
        compiled=re.compile(
            r"(?i:\bname)\s*[:=][ \t]*(?P<val>[A-Z][A-Za-z'.\-]+(?:[ \t]+[A-Z][A-Za-z'.\-]+){0,3})",
            re.MULTILINE,
        ),
        validator=_name_ok,
    ),
    Detector(
        key="DATE_OF_BIRTH",
        detector_id="date_of_birth",
        kind="contextual",
        compiled=re.compile(
            r"(?i)\b(?:dob|d\.o\.b\.?|date\s*of\s*birth|born)\s*[:=]?\s*"
            r"(?P<val>\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}|\d{4}-\d{2}-\d{2}|"
            r"(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4})",
            re.MULTILINE,
        ),
    ),
    Detector(
        key="ADDRESS",
        detector_id="street_address",
        kind="contextual",
        compiled=re.compile(
            r"(?i)\b(?:address|addr|street|residence|mailing\s+address)\s*[:=]\s*(?P<val>[^\r\n]{8,120})",
            re.MULTILINE,
        ),
        validator=_address_ok,
    ),
]


def compile_custom_rules(
    custom_rules: Sequence[CustomRuleIn | dict] | None,
) -> list[CompiledCustomRule]:
    """Validate and compile up to 10 user-defined regex detection rules."""
    if not custom_rules:
        return []
    if len(custom_rules) > _MAX_CUSTOM_RULES:
        raise ValueError(
            f"At most {_MAX_CUSTOM_RULES} custom rules are allowed per request."
        )

    compiled_rules: list[CompiledCustomRule] = []
    for raw_rule in custom_rules:
        rule = (
            CustomRuleIn.model_validate(raw_rule)
            if isinstance(raw_rule, dict)
            else raw_rule
        )
        name = rule.name.strip().upper()
        if not _CUSTOM_RULE_NAME_RE.fullmatch(name):
            raise ValueError(
                f"Invalid custom rule name '{name}': must match ^[A-Z][A-Z0-9_]{{1,31}}$."
            )
        if not rule.pattern or not rule.pattern.strip():
            raise ValueError(f"Custom rule '{name}' pattern must not be empty.")
        if len(rule.pattern) > _MAX_CUSTOM_PATTERN_LEN:
            raise ValueError(
                f"Custom rule '{name}' pattern exceeds {_MAX_CUSTOM_PATTERN_LEN} characters."
            )
        try:
            compiled = re.compile(rule.pattern, re.MULTILINE)
        except re.error as exc:
            raise ValueError(
                f"Invalid regex pattern for custom rule '{name}': {exc}"
            ) from exc
        if compiled.search("") is not None:
            raise ValueError(
                f"Custom rule '{name}' pattern must not match an empty string."
            )
        compiled_rules.append(
            CompiledCustomRule(
                name=name,
                entity_type=f"CUSTOM_{name}",
                category=rule.category,
                weight=rule.weight,
                compiled=compiled,
            )
        )
    return compiled_rules


def _overlaps(a_start: int, a_end: int, b_start: int, b_end: int) -> bool:
    return a_start < b_end and b_start < a_end


def detect_candidates(
    text: str,
    mode: str,
    compiled_custom_rules: Sequence[CompiledCustomRule] | None = None,
) -> list[Candidate]:
    """Run all active detectors for the given mode and emit raw candidates."""
    candidates: list[Candidate] = []
    aadhaar_spaced_spans: list[tuple[int, int]] = []
    phone_excluded_spans: list[tuple[int, int]] = []
    account_excluded_spans: list[tuple[int, int]] = []

    for det in DETECTORS:
        spec = ENTITY_SPECS[det.key]
        if mode not in spec.modes:
            continue
        if det.is_phone or det.is_account:
            continue

        for match in det.compiled.finditer(text):
            entity_type = det.key
            if det.kind == "contextual":
                try:
                    val = match.group("val")
                except IndexError:
                    continue
                if not val:
                    continue
                start, end = match.span("val")
            else:
                val = match.group(0)
                start, end = match.span(0)

            if det.is_db_uri:
                scheme = match.group("scheme").lower()
                entity_type = _DB_SCHEME_MAP.get(scheme, "DB_URI_POSTGRES")
                stripped = val.rstrip("),;.")
                if len(stripped) != len(val):
                    end -= len(val) - len(stripped)
                    val = stripped

            if det.is_openai:
                if (
                    val.startswith("sk-ant-")
                    or _STRIPE_GUARD_RE.search(val)
                    or _GITHUB_GUARD_RE.search(val)
                ):
                    continue

            if det.is_aadhaar_unspaced:
                if any(_overlaps(start, end, s, e) for s, e in aadhaar_spaced_spans):
                    continue

            if det.validator is not None and not det.validator(val):
                continue

            if det.is_aadhaar_spaced:
                aadhaar_spaced_spans.append((start, end))

            if entity_type in ("CREDIT_CARD", "SSN", "AADHAAR", "DATE_OF_BIRTH", "IPV4") or entity_type.startswith("DB_URI_"):
                phone_excluded_spans.append((start, end))
            if entity_type in ("CREDIT_CARD", "SSN", "AADHAAR"):
                account_excluded_spans.append((start, end))

            cand_spec = ENTITY_SPECS[entity_type]
            candidates.append(
                Candidate(
                    start=start,
                    end=end,
                    entity_type=entity_type,
                    priority=cand_spec.priority,
                    detector_key=det.detector_id,
                    value=val,
                )
            )

    phone_spans: list[tuple[int, int]] = []
    for det in DETECTORS:
        if not det.is_phone:
            continue
        spec = ENTITY_SPECS[det.key]
        if mode not in spec.modes:
            continue
        for match in det.compiled.finditer(text):
            val = match.group(0)
            start, end = match.span(0)
            num_digits = len(digits_only(val))
            if num_digits < 10 or num_digits > 15:
                continue
            if any((start == s and end == e) or _overlaps(start, end, s, e) for s, e in phone_excluded_spans):
                continue
            phone_spans.append((start, end))
            account_excluded_spans.append((start, end))
            candidates.append(
                Candidate(
                    start=start,
                    end=end,
                    entity_type=det.key,
                    priority=spec.priority,
                    detector_key=det.detector_id,
                    value=val,
                )
            )

    for det in DETECTORS:
        if not det.is_account:
            continue
        spec = ENTITY_SPECS[det.key]
        if mode not in spec.modes:
            continue
        for match in det.compiled.finditer(text):
            val = match.group("val")
            if not val:
                continue
            start, end = match.span("val")
            if any(_overlaps(start, end, s, e) for s, e in account_excluded_spans):
                continue
            candidates.append(
                Candidate(
                    start=start,
                    end=end,
                    entity_type=det.key,
                    priority=spec.priority,
                    detector_key=det.detector_id,
                    value=val,
                )
            )

    for crule in compiled_custom_rules or ():
        for match in crule.compiled.finditer(text):
            val = match.group(0)
            start, end = match.span(0)
            if not val or start == end:
                continue
            candidates.append(
                Candidate(
                    start=start,
                    end=end,
                    entity_type=crule.entity_type,
                    priority=_CUSTOM_RULE_PRIORITY,
                    detector_key="custom_rule",
                    value=val,
                )
            )

    return candidates
