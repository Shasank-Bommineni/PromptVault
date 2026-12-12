"""Pytest configuration forcing Demo Mode with no outbound network calls."""

from __future__ import annotations

import os

import pytest

os.environ["PROMPTVAULT_DEMO_MODE"] = "1"
os.environ["GEMINI_API_KEY"] = ""

@pytest.fixture()
def client():
    """Return a FastAPI TestClient running in deterministic Demo Mode."""
    from fastapi.testclient import TestClient
    from app.main import app

    with TestClient(app) as tc:
        yield tc
