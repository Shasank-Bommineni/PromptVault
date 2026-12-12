# PromptVault Architecture & Build Decisions

## Fixed Decisions (Section 1 & Add-on Integration)

| Decision | Locked Value | Rationale |
|---|---|---|
| Placeholder syntax (`TAG_MODE`) | `[[TYPE_N]]` | Double ASCII square brackets, UPPERCASE ASCII type, underscore, 1-based integer. Avoids `<TYPE_1>` which LLMs often alter as XML/HTML tags. |
| Format-preserving decoys (`SHADOW_TWIN`) | Synthetic non-colliding dummy values indexed by match counter `i` | Preserves syntax for code/configs while keeping zero real secrets on the wire. Uses a monotonic per-unique-secret counter `i` so shared templates (e.g., `sk-shadow-canary-{i:04d}-mock99`) never collide across different entity types. |
| Default `masking_mode` compatibility | Backend schema defaults to `"TAG_MODE"`; UI toggle defaults to `"SHADOW_TWIN"` | Preserves 100% backwards compatibility with existing backend contracts, `payload_example.json`, `test_api.py`, and `smoke.py` (`[[TYPE_N]]`), while exposing `"SHADOW_TWIN"` prominently in the frontend toggle (`Shadow Twin Decoys` \| `Bracketed Tags`). |
| Numbering | Order of first appearance in composed text | Deterministic across repeated runs; identical `(type, value)` pairs reuse the same placeholder or decoy. |
| NER / PII strategy | Pure Python `re` + deterministic validators (Luhn, Verhoeff, IPv4, SSN) | Zero ML weights, zero external downloads, deterministic latency <20 ms. |
| DB URI scheme rule | Seven supported DB types (`DB_URI_POSTGRES`, `DB_URI_COCKROACH`, `DB_URI_MYSQL`, `DB_URI_MONGO`, `DB_URI_REDIS`, `DB_URI_AMQP`, `DB_URI_MSSQL`) | `sqlserver://` maps to `DB_URI_MSSQL`; `clickhouse` alias dropped to maintain a single unambiguous scheme-to-type mapping. |
| Streaming | None (single request/response) | Enables full leak-guard verification before outbound transmission and clean single-pass rehydration on the full model response. |
| LLM | `google-genai` SDK (`gemini-2.5-flash`, fallback `gemini-2.0-flash`) + mandatory Demo Mode | App never crashes without `GEMINI_API_KEY`; falls back cleanly on model errors. |
| Frontend stack | Vite 5 + React 18 (`.jsx`, no TypeScript) + Tailwind CSS 3.4 | Fast cold start, zero external CDN or font fetches, `<pre class="whitespace-pre-wrap">` for safe response rendering. |
| CORS & API host | Vite `/api` proxy to `http://127.0.0.1:8000` + `CORSMiddleware` backup | Avoids Windows IPv6 `::1` localhost ambiguity and eliminates browser CORS issues. |
| Ephemeral vault | In-process `dict`, TTL 1800s, lazy eviction, `threading.RLock` | Session-scoped RAM-only storage with zero disk or database persistence. |
| Presets | Single source of truth in `backend/app/samples.py` via `GET /api/samples` | Prevents drift between backend verification and frontend UI. |

## Deviations

_None._
