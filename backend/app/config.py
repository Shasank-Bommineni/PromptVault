"""Application configuration loaded from environment variables and .env."""

from __future__ import annotations

from functools import cached_property

from pydantic_settings import BaseSettings, SettingsConfigDict


def _genai_available() -> bool:
    try:
        from google import genai  # noqa: F401
        return True
    except Exception:
        return False


class Settings(BaseSettings):
    """PromptVault runtime configuration."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    gemini_fallback_model: str = "gemini-2.0-flash"
    promptvault_demo_mode: str = "0"
    promptvault_cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    promptvault_vault_ttl_seconds: int = 1800
    promptvault_max_input_chars: int = 50000

    @cached_property
    def cors_origin_list(self) -> list[str]:
        """Parse comma-separated CORS origins."""
        return [
            origin.strip()
            for origin in self.promptvault_cors_origins.split(",")
            if origin.strip()
        ]

    @property
    def vault_ttl_seconds(self) -> int:
        """Vault entry TTL in seconds."""
        return self.promptvault_vault_ttl_seconds

    @property
    def max_input_chars(self) -> int:
        """Maximum accepted input character length."""
        return self.promptvault_max_input_chars

    @property
    def is_demo_mode(self) -> bool:
        """True when demo mode is forced, API key is absent, or SDK import fails."""
        return (
            self.promptvault_demo_mode.strip() == "1"
            or not self.gemini_api_key.strip()
            or not _genai_available()
        )


settings = Settings()
