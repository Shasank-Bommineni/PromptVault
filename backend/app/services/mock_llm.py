"""Deterministic local Demo Mode LLM stub."""

from __future__ import annotations

from app.privacy.types import Entity

_SECRET_HINT = (
    "Live credential. Rotate immediately and store in a secrets manager; never inline it in source."
)
_DB_URI_HINT = (
    "Connection string with embedded credentials. Prefer short-lived auth or a pooler with a secret reference."
)
_JWT_HINT = "Signed token. Treat as a bearer credential; short expiry and rotation required."
_CONTACT_HINT = "Personal identifier covered by GDPR/CCPA. Keep redacted in transit."
_REGULATED_HINT = "Regulated identifier. Access must be logged and minimized."
_CARD_HINT = "Payment card data (PCI-DSS). Never let it reach a third party unmasked."
_NETWORK_HINT = "Internal network address. Masking prevents topology disclosure."
_PERSONAL_HINT = "Personal data. Redact unless explicitly required."

MOCK_HINTS: dict[str, str] = {
    "PRIVATE_KEY": _SECRET_HINT,
    "AWS_SECRET_ACCESS_KEY": _SECRET_HINT,
    "AWS_ACCESS_KEY_ID": _SECRET_HINT,
    "GCP_API_KEY": _SECRET_HINT,
    "OPENAI_API_KEY": _SECRET_HINT,
    "STRIPE_KEY": _SECRET_HINT,
    "GITHUB_TOKEN": _SECRET_HINT,
    "ANTHROPIC_API_KEY": _SECRET_HINT,
    "SLACK_TOKEN": _SECRET_HINT,
    "PASSWORD": _SECRET_HINT,
    "BEARER_TOKEN": _SECRET_HINT,
    "DB_URI_POSTGRES": _DB_URI_HINT,
    "DB_URI_MONGO": _DB_URI_HINT,
    "DB_URI_MYSQL": _DB_URI_HINT,
    "DB_URI_REDIS": _DB_URI_HINT,
    "DB_URI_AMQP": _DB_URI_HINT,
    "DB_URI_MSSQL": _DB_URI_HINT,
    "DB_URI_COCKROACH": _DB_URI_HINT,
    "JWT": _JWT_HINT,
    "EMAIL": _CONTACT_HINT,
    "PHONE": _CONTACT_HINT,
    "SSN": _REGULATED_HINT,
    "AADHAAR": _REGULATED_HINT,
    "PAN_CARD": _REGULATED_HINT,
    "ACCOUNT_NUMBER": _REGULATED_HINT,
    "MRN": _REGULATED_HINT,
    "CREDIT_CARD": _CARD_HINT,
    "IPV4": _NETWORK_HINT,
    "NAME": _PERSONAL_HINT,
    "ADDRESS": _PERSONAL_HINT,
    "DATE_OF_BIRTH": _PERSONAL_HINT,
}


def mock_response(
    sanitized_text: str,
    entities: list[Entity],
    task: str,
    mode: str,
) -> str:
    """Return a deterministic mock assistant response echoing all placeholders verbatim."""
    seen: set[str] = set()
    unique_entities: list[Entity] = []
    for ent in entities:
        if ent.placeholder not in seen:
            seen.add(ent.placeholder)
            unique_entities.append(ent)

    findings_lines: list[str] = []
    for ent in unique_entities:
        hint = MOCK_HINTS.get(ent.entity_type, _PERSONAL_HINT)
        findings_lines.append(
            f"- {ent.placeholder} ({ent.entity_type}, {ent.length} chars): {hint}"
        )
    if not findings_lines:
        findings_lines.append("- None detected (input contained no matching sensitive entities).")

    first_token = unique_entities[0].placeholder if unique_entities else "sensitive credentials"

    return (
        "[DEMO MODE — deterministic local stub. Set GEMINI_API_KEY in backend/.env for real Gemini inference.]\n\n"
        f"Task: {task}\n"
        f"Security mode: {mode}\n"
        f"Redacted values in this request: {len(entities)} (all represented as protected placeholders)\n\n"
        "Findings\n"
        + "\n".join(findings_lines)
        + "\n\nRecommended next steps\n"
        "1. Rotate every long-lived credential listed above and move it to a secrets manager.\n"
        f"2. Keep {first_token} out of source control; reference it through environment injection.\n"
        "3. Re-run this prompt after rotation to confirm the sanitized payload is clean."
    )
