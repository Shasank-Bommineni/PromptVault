"""PromptVault FastAPI application entry point."""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.errors import register_exception_handlers
from app.routers import audit, health, privacy, samples_router

app = FastAPI(
    title="PromptVault",
    version="1.0.0",
    description="Zero-leak reversible AI privacy firewall",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=False,
)

register_exception_handlers(app)

app.include_router(health.router, prefix="/api")
app.include_router(samples_router.router, prefix="/api")
app.include_router(privacy.router, prefix="/api")
app.include_router(audit.router, prefix="/api")


@app.get("/")
def root() -> dict[str, str]:
    """Service discovery metadata."""
    return {"service": "PromptVault", "docs": "/docs", "health": "/api/health"}
