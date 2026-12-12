# PromptVault

![Version](https://img.shields.io/badge/version-1.0.0-10B981) ![License](https://img.shields.io/badge/license-MIT-22D3EE) ![Mode](https://img.shields.io/badge/privacy-zero--leak-F59E0B) ![Platform](https://img.shields.io/badge/platform-Windows%20PowerShell-blue)

**PromptVault** is a zero-leak, reversible AI privacy firewall and proxy that strips secrets, credentials, and regulated PII locally before a single byte leaves your machine, sends only masked payloads to Google Gemini, and re-hydrates real values back into the response in RAM.

---

## The Problem

Engineers and analysts routinely paste `.env` files, stack traces, database URIs, customer records, and API keys directly into cloud AI chat windows. Once submitted, raw credentials cross the network boundary, enter third-party inference logs, and cannot be recalled.

PromptVault solves this with a transparent 3-column **X-Ray Privacy Console** supporting two reversible masking modes:
- **Shadow Twin Decoys (`SHADOW_TWIN`)**: Replaces each detected secret with a format-preserving synthetic decoy (e.g., `AKIA99SHADOW0001FAKE`, `sk-shadow-canary-0002-mock99`, `canary.user.3@shadow-mock.test`) so code and configs remain syntactically valid for LLM reasoning.
- **Bracketed Tags (`TAG_MODE`)**: Replaces each detected secret with a deterministic `[[TYPE_N]]` placeholder (`[[AWS_ACCESS_KEY_ID_1]]`, `[[DB_URI_POSTGRES_1]]`).

### Key Capabilities

- **Custom Policy Rules**: Define session-scoped custom regex rules (`CUSTOM_<NAME>`, category, risk weight) in the UI drawer with ReDoS safety validation and live re-sanitization.
- **Drag-and-Drop File Sanitizer & Download**: Drop `.env`, `.py`, `.js`, `.json`, `.yaml`, `.sql`, `.log`, or config files directly into Panel 1 and download `sanitized_<filename>` from Panel 2.
- **Entity Inspector**: Inspect every detected placeholder/decoy, entity type, category, detector source, and character length inside Panel 2's `Entities` tab.
- **Standalone External Re-Hydration (`/api/rehydrate`)**: Paste responses from any external AI chat window (ChatGPT, Claude, Copilot) into Panel 3 to restore masked placeholders or Shadow Twin decoys locally from your active session vault.
- **Regulatory Compliance Mapping & Live Vault TTL**: Automatic framework pills (`PCI-DSS`, `HIPAA`, `GDPR/CCPA`, `Cloud IAM`, `Internal Network`) in the proof bar alongside a live `TTL: MM:SS` countdown for the 30-minute RAM vault.
- **Zero-Leak Certificate Export (`GET /api/audit/export`)**: Download metadata-only compliance certificates in Markdown (`promptvault-compliance-certificate.md`) or JSON (`promptvault-compliance-certificate.json`) with zero raw secret values.
- **Live Adversarial Self-Test (`POST /api/selftest`)**: Click **Verify Firewall** in the header to run 8 deterministic in-memory probes (raw/URL-encoded/Base64 LeakGuard bypass checks, DB URI overlap priority, Anthropic vs OpenAI guard, Luhn/Verhoeff checksum rejection, env reference exclusion, and Shadow Twin round-trip) without touching vault or audit stores.

---

## Architecture & Data Flow

```mermaid
flowchart LR
    U[User pastes secret\n+ PII] --> D[Detectors\nregex + Luhn/Verhoeff]
    D --> E[Sanitization Engine\noverlap resolve +\ndeterministic placeholders]
    E --> L{Leak Guard\nsecret substring\nscan}
    L -- trip --> X[500 LEAK_GUARD_TRIPPED\nno network call]
    L -- pass --> G[Gemini API\nmasked payload only]
    E --> V[(Ephemeral Vault\nin-memory, TTL 30m)]
    G --> R[Rehydrator\ntolerant [[...]] match]
    V --> R
    R --> UI[Restored Response]
```

---

## Windows Quickstart (PowerShell)

PromptVault runs completely locally on `127.0.0.1` with zero external databases, zero Docker, and zero ML model downloads.

### Option A: Single-command launcher
```powershell
.\start-all.ps1
```

### Option B: Two terminals (recommended for development)

**Terminal 1 — Backend (`http://127.0.0.1:8000`)**
```powershell
.\start-backend.ps1
```
*(Creates `backend\.venv`, installs `requirements.txt`, copies `backend\.env.example` to `backend\.env`, and starts `uvicorn` on `127.0.0.1:8000`.)*

**Terminal 2 — Frontend (`http://127.0.0.1:5173`)**
```powershell
.\start-frontend.ps1
```
*(Installs npm packages and starts Vite on `127.0.0.1:5173` with `/api` proxied to `127.0.0.1:8000`.)*

Open `http://127.0.0.1:5173` in your browser. Without a `GEMINI_API_KEY` in `backend\.env`, PromptVault automatically boots in **Demo Mode** using a deterministic local stub so the full mask → leak-guard → rehydrate loop works offline.

---

## 60–90 Second Demo Script (5 Exact Clicks)

1. **Click 1 — Load `Leaked AWS + Postgres Config` preset** in Panel 1 (`1 · RAW INPUT`). Immediately observe Panel 2 (`2 · SANITIZED NETWORK PAYLOAD`) populate with amber decoy/tag pills, `Leak guard: PASSED`, and the header badge switch to `RISK 100 · CRITICAL`.
2. **Click 2 — Toggle `Bracketed Tags` / `Shadow Twin Decoys`** in the header bar to show instant re-masking between `[[AWS_ACCESS_KEY_ID_1]]` placeholders and format-preserving `AKIA99SHADOW0001FAKE` decoys.
3. **Click 3 — Click `Sanitize & Send`** to run the full pipeline. Watch Panel 3 (`3 · RESTORED AI RESPONSE`) render with emerald-highlighted restored values locally and the `0 Real Bytes Leaked` proof badge, then click `Raw (placeholder view)` to prove the LLM never saw real secrets.
4. **Click 4 — Click `Patient Medical & Finance Record` preset** (auto-switches to `Enterprise` mode, masking 13 HIPAA/PCI entities including Name, MRN, DOB, Address, SSN, Aadhaar, PAN, and Card), then toggle to `Developer` mode to show contextual PII unmasked while hard credentials/IDs remain protected.
5. **Click 5 — Expand `Ephemeral audit log`**, inspect the metadata-only SHA-256 prefixes (zero secret values), and click **`Burn Vault`** in the header to purge all RAM mappings to `0`.

---

## API Reference

| Method & Path | Purpose | Key Request Fields | Key Response Fields |
|---|---|---|---|
| `GET /api/health` | Service status & vault counts | — | `status`, `demo_mode`, `model`, `vault` |
| `GET /api/samples` | Preset fake leak samples | — | Array of `{id, title, subtitle, mode, text}` |
| `POST /api/sanitize` | Local-only X-Ray preview (no LLM, no vault write) | `text`, `mode`, `instruction`, `masking_mode`, `custom_rules` | `sanitized_text`, `outbound_payload`, `entities`, `risk` (incl. `compliance_frameworks`), `leak_guard`, `shadow_twin_stats` |
| `POST /api/analyze` | Full sanitize → leak-guard → Gemini/Demo → rehydrate flow | `text`, `mode`, `task`, `instruction`, `session_id`, `masking_mode`, `custom_rules` | All `SanitizeResponse` fields + `raw_response_text`, `restored_response_text`, `model`, `rehydration`, `audit` |
| `POST /api/rehydrate` | Restore placeholders/decoys in external LLM output using session vault | `text`, `session_id` | `session_id`, `restored_text`, `rehydration` |
| `GET /api/audit` | Metadata-only outbound audit rows | `limit`, `session_id` | `rows` (`sha256_prefix`, no raw values), `total` |
| `GET /api/audit/export` | Export zero-leak compliance certificate (JSON or Markdown) | `session_id`, `format` (`json` \| `markdown`), `limit` | Compliance summary, framework breakdown, `vault_stats`, `zero_leak_attestation`, `rows` (or `.md` download) |
| `POST /api/selftest` | Run 8 fast in-memory adversarial security probes | — | `passed`, `total`, `duration_ms`, `probes` (`id`, `name`, `passed`, `latency_ms`, `detail`) |
| `POST /api/vault/purge` | Destroy session RAM mappings | `session_id` | `purged`, `session_id` |
| `GET /api/vault/stats` | Session vault count & TTL | `session_id` | `entries`, `age_seconds`, `ttl_remaining` |

---

## Detection Matrix

| Entity Type | Category | Mode | Priority | Validator / Guard |
|---|---|---|---|---|
| `PRIVATE_KEY` | `secret` | Developer & Enterprise | 100 | PEM header/footer block (`DOTALL`) |
| `AWS_SECRET_ACCESS_KEY` | `secret` | Developer & Enterprise | 95 | Contextual label + `is_env_reference` |
| `DB_URI_POSTGRES` / `MYSQL` / `MONGO` / `REDIS` / `AMQP` / `MSSQL` / `COCKROACH` | `secret` | Developer & Enterprise | 90 | Scheme alternation + trailing punctuation trim |
| `PASSWORD` | `secret` | Developer & Enterprise | 88 | Contextual label + `is_env_reference` |
| `BEARER_TOKEN` | `credential` | Developer & Enterprise | 86 | Contextual `Bearer ` prefix |
| `JWT` | `credential` | Developer & Enterprise | 85 | Three-segment `eyJ...` structure |
| `ANTHROPIC_API_KEY` | `secret` | Developer & Enterprise | 81 | `sk-ant-...` prefix (beats OpenAI) |
| `AWS_ACCESS_KEY_ID`, `GCP_API_KEY`, `OPENAI_API_KEY`, `STRIPE_KEY`, `GITHUB_TOKEN` | `secret` | Developer & Enterprise | 80 | Key prefix + length/overlap guards |
| `SLACK_TOKEN` | `secret` | Developer & Enterprise | 78 | `xox[abprs]-...` prefix |
| `CREDIT_CARD` | `pii` | Developer & Enterprise | 75 | Luhn checksum (13–19 digits) |
| `SSN`, `AADHAAR`, `PAN_CARD` | `pii` | Developer & Enterprise | 70 | SSN range rules, Verhoeff checksum (unspaced Aadhaar) |
| `EMAIL`, `PHONE` | `pii` | Developer & Enterprise | 60 | Format + 10–15 digit phone guard |
| `IPV4` | `network` | Developer & Enterprise | 40 | Octets 0–255; excludes `0.0.0.0`, `127.0.0.1`, `255.255.255.255` |
| `ACCOUNT_NUMBER` | `pii` | Enterprise only | 60 | Contextual label + non-card/SSN/phone guard |
| `MRN` | `pii` | Enterprise only | 55 | Contextual `MRN` / `Patient ID` prefix |
| `NAME`, `DATE_OF_BIRTH` | `pii` | Enterprise only | 50 | Contextual label + stoplist |
| `ADDRESS` | `pii` | Enterprise only | 45 | Contextual label + non-URL guard |

*(All sample credentials in `backend/app/samples.py` are synthetic/fake test values for demonstration only.)*

---

## Security Properties

- **100% Local Pre-Egress Sanitization**: Detection, overlap resolution, and masking execute in pure Python on `127.0.0.1` before any outbound call.
- **Pre-Flight Leak Guard (`leakguard.py`)**: Scans serialized outbound JSON for raw secrets, URL-encoded forms, Base64-encoded forms, and case variants. Trips HTTP `500 LEAK_GUARD_TRIPPED` and aborts before calling Gemini if any secret is found.
- **RAM-Only Ephemeral Vault (`vault.py`)**: `threading.RLock`-protected in-memory `dict` with 1800s lazy TTL eviction and instant `Burn Vault` purge. Zero disk writes, zero databases.
- **Irreversible Audit Log (`audit_log.py`)**: Stores only 8-character SHA-256 prefixes, entity types, placeholder names, and character lengths—never raw values.
- **Single-Pass Tolerant Re-Hydration (`rehydrate.py`)**: Restores `[[TYPE_N]]` (including bracket/whitespace drift) and Shadow Twin decoys in one forward pass without re-scanning substituted output.

---

## Honest Limitations

- **Regex + deterministic validators only**: Arbitrary unlabeled secrets (e.g., an unlabeled random 32-character hex token with no prefix or key name) or free-form prose names without label prefixes (`Patient Name:`, `Name:`) are intentionally not guessed to avoid false-positive code corruption.
- **Ephemeral session state**: Restarting the backend or waiting past the 30-minute TTL destroys the placeholder-to-secret vault; previously returned responses remain readable in your browser, but subsequent turns will need fresh sanitization.
- **Gemini model drift**: While PromptVault instructs Gemini to preserve placeholders and Shadow Twin decoys verbatim, external models can occasionally drop or paraphrase an identifier (surfaced via `UNRESOLVED_PLACEHOLDER` warnings).

---

## Roadmap

- Persistent local YAML policy packs for team-shared custom rule presets.
- Optional SARIF export alongside JSON and Markdown compliance certificates.
- Multi-turn conversation thread memory bound to session TTL.

---

## License

MIT License — see repository terms.
