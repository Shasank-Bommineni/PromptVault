"""Single source of truth for entity types, categories, risk weights, and modes."""

from __future__ import annotations

from dataclasses import dataclass
from enum import Enum


class Category(str, Enum):
    """High-level classification for detected sensitive entities."""

    SECRET = "secret"
    CREDENTIAL = "credential"
    PII = "pii"
    NETWORK = "network"


@dataclass(frozen=True)
class EntitySpec:
    """Registry definition for a detectable entity type."""

    key: str
    category: Category
    weight: int
    priority: int
    modes: frozenset[str]


@dataclass(frozen=True)
class Entity:
    """A single resolved entity occurrence in composed text."""

    placeholder: str
    entity_type: str
    detector: str
    category: str
    start: int
    end: int
    length: int


BOTH_MODES = frozenset({"developer", "enterprise"})
ENTERPRISE_ONLY = frozenset({"enterprise"})

ENTITY_SPECS: dict[str, EntitySpec] = {
    "PRIVATE_KEY": EntitySpec("PRIVATE_KEY", Category.SECRET, 40, 100, BOTH_MODES),
    "AWS_SECRET_ACCESS_KEY": EntitySpec("AWS_SECRET_ACCESS_KEY", Category.SECRET, 35, 95, BOTH_MODES),
    "DB_URI_POSTGRES": EntitySpec("DB_URI_POSTGRES", Category.SECRET, 30, 90, BOTH_MODES),
    "DB_URI_MONGO": EntitySpec("DB_URI_MONGO", Category.SECRET, 30, 90, BOTH_MODES),
    "DB_URI_MYSQL": EntitySpec("DB_URI_MYSQL", Category.SECRET, 30, 90, BOTH_MODES),
    "DB_URI_REDIS": EntitySpec("DB_URI_REDIS", Category.SECRET, 30, 90, BOTH_MODES),
    "DB_URI_AMQP": EntitySpec("DB_URI_AMQP", Category.SECRET, 30, 90, BOTH_MODES),
    "DB_URI_MSSQL": EntitySpec("DB_URI_MSSQL", Category.SECRET, 30, 90, BOTH_MODES),
    "DB_URI_COCKROACH": EntitySpec("DB_URI_COCKROACH", Category.SECRET, 30, 90, BOTH_MODES),
    "PASSWORD": EntitySpec("PASSWORD", Category.SECRET, 20, 88, BOTH_MODES),
    "BEARER_TOKEN": EntitySpec("BEARER_TOKEN", Category.CREDENTIAL, 20, 86, BOTH_MODES),
    "JWT": EntitySpec("JWT", Category.CREDENTIAL, 25, 85, BOTH_MODES),
    "ANTHROPIC_API_KEY": EntitySpec("ANTHROPIC_API_KEY", Category.SECRET, 30, 81, BOTH_MODES),
    "AWS_ACCESS_KEY_ID": EntitySpec("AWS_ACCESS_KEY_ID", Category.SECRET, 30, 80, BOTH_MODES),
    "GCP_API_KEY": EntitySpec("GCP_API_KEY", Category.SECRET, 30, 80, BOTH_MODES),
    "OPENAI_API_KEY": EntitySpec("OPENAI_API_KEY", Category.SECRET, 30, 80, BOTH_MODES),
    "STRIPE_KEY": EntitySpec("STRIPE_KEY", Category.SECRET, 30, 80, BOTH_MODES),
    "GITHUB_TOKEN": EntitySpec("GITHUB_TOKEN", Category.SECRET, 30, 80, BOTH_MODES),
    "SLACK_TOKEN": EntitySpec("SLACK_TOKEN", Category.SECRET, 25, 78, BOTH_MODES),
    "CREDIT_CARD": EntitySpec("CREDIT_CARD", Category.PII, 25, 75, BOTH_MODES),
    "SSN": EntitySpec("SSN", Category.PII, 25, 70, BOTH_MODES),
    "AADHAAR": EntitySpec("AADHAAR", Category.PII, 22, 70, BOTH_MODES),
    "PAN_CARD": EntitySpec("PAN_CARD", Category.PII, 20, 70, BOTH_MODES),
    "EMAIL": EntitySpec("EMAIL", Category.PII, 8, 60, BOTH_MODES),
    "PHONE": EntitySpec("PHONE", Category.PII, 8, 60, BOTH_MODES),
    "IPV4": EntitySpec("IPV4", Category.NETWORK, 5, 40, BOTH_MODES),
    "ACCOUNT_NUMBER": EntitySpec("ACCOUNT_NUMBER", Category.PII, 15, 60, ENTERPRISE_ONLY),
    "MRN": EntitySpec("MRN", Category.PII, 12, 55, ENTERPRISE_ONLY),
    "NAME": EntitySpec("NAME", Category.PII, 10, 50, ENTERPRISE_ONLY),
    "DATE_OF_BIRTH": EntitySpec("DATE_OF_BIRTH", Category.PII, 10, 50, ENTERPRISE_ONLY),
    "ADDRESS": EntitySpec("ADDRESS", Category.PII, 10, 45, ENTERPRISE_ONLY),
}
