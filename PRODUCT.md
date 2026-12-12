# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Developers, DevOps engineers, and security/compliance analysts working on local workstations (`127.0.0.1`) who need to inspect, fix, or summarize code, configs, `.env` files, and regulated PII records with Gemini without transmitting real secrets.

## Product Purpose

PromptVault strips secrets, credentials, and PII locally in Python before any outbound request to Google Gemini, verifies zero secret leakage via `LeakGuard`, and re-hydrates real values locally in RAM from a 30-minute ephemeral vault.

## Positioning

Dual reversible masking (`Shadow Twin` format-preserving synthetic decoys and `[[TYPE_N]]` bracketed tags), deterministic pre-egress `LeakGuard` verification, custom runtime regex policies, and an 8-probe adversarial self-test running locally on `127.0.0.1`.

## Operating Context

Single-workspace split-pane operator console used during debugging, security reviews, and compliance audits; supports live Gemini inference and offline deterministic Demo Mode, plus drag-and-drop file loading, external output re-hydration, and metadata-only audit export.

## Capabilities and Constraints

- Local-only binding (`127.0.0.1:8000` FastAPI, `127.0.0.1:5173` Vite).
- Zero raw secret values in logs, error bodies, audit records, or client state outside raw input and restored output.
- React 18 (`.jsx`, no TypeScript), Vite 5, Tailwind CSS 3.4, `lucide-react` icons only; zero external CDNs or hosted fonts.
- Pinned visual constraints from user brief: main `#6B5B7B`, secondary main `#2B2B2E`, accent `#F2C14E`, minimal copy with no unnecessary explanations, no emojis, and no purple gradients.

## Brand Commitments

- **Color Palette (pinned):** `#6B5B7B` (main), `#2B2B2E` (second main / charcoal ground), `#F2C14E` (accent).
- **Surface Discipline:** Solid flat surfaces only; zero purple gradients; zero emojis.
- **Copy Discipline:** Terse, plain interface labels; no helper paragraphs, filler subtitles, or redundant status callouts.

## Evidence on Hand

Working FastAPI backend (`backend/app/`) with 35 passing pytest tests and 7/7 live HTTP smoke checks, plus React/Vite frontend (`frontend/src/`) with all Wave 1 and Wave 2 API endpoints wired.

## Product Principles

1. **Tool disappears into the task:** Controls and data take priority over chrome, marketing subtitles, and decorative badges.
2. **Zero-leak honesty:** Outbound state, risk, and vault status are shown factually without hype or repeated banners.
3. **Consistent, minimal affordances:** Every control shares one crisp surface grammar across input, payload inspection, restored output, and audit drawer.
