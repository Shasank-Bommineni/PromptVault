# PromptVault Two-Wave Hackathon Upgrade Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver two major hackathon feature waves as separate PRs against `main`: **Wave 1** (Custom Policy Rules, Drag-and-Drop File Sanitization & Download, Entity Inspector, and Standalone Multi-Turn Re-Hydration) and **Wave 2** (Regulatory Compliance Framework Mapping, Zero-Leak Compliance Certificate Export, Live Adversarial Red-Team Self-Test Suite, and Vault TTL Telemetry).

**Architecture:** All new backend capabilities extend existing FastAPI routers (`privacy.py`, `audit.py`), schemas (`schemas.py`), and pure Python privacy modules (`detectors.py`, `engine.py`, `risk.py`) with optional additive fields so 100% of v1.0.0 endpoints, unit tests, and `scripts/smoke.py` remain backwards-compatible. Frontend additions extend `useAnalyze.js`, `api.js`, and the existing 3-column X-Ray UI with zero new npm or pip dependencies.

**Tech Stack:** Python 3.12, FastAPI, Pydantic v2, React 18 (JSX), Vite 5, Tailwind CSS 3.4, Lucide React.

**Spec:** Built directly on the PromptVault v1.0.0 Master Specification + Synthetic Shadow Twin Add-on (`README.md`, `DECISIONS.md`).

## Global Constraints

- Zero raw secret values may ever appear in logs, error responses, audit rows, compliance exports, self-test output, or frontend state outside Raw Input and Restored Response.
- Windows PowerShell only; zero new pip or npm dependencies; zero external CDNs or ML models.
- All v1.0.0 schemas (`SanitizeRequest`, `AnalyzeRequest`, `SanitizeResponse`, `AnalyzeResponse`, `RiskOut`) remain backwards-compatible; new fields are optional with safe defaults.
- All servers bind to `127.0.0.1` only.
- Existing 21 pytest tests + `python scripts/smoke.py` (`7/7 PASSED`) + `npm run build` must remain green at every task boundary.

## Review Focus

1. **ReDoS / empty-match custom regexes:** User-supplied custom policy regexes like `.*`, `(a+)+`, or `^$` must be validated (length <= 200, non-empty match guard, compile check) and must never freeze the sanitizer or loop infinitely.
2. **Custom rule vs built-in type collisions:** Custom rule names must be validated (`^[A-Z][A-Z0-9_]{1,31}$`) and cannot overwrite reserved built-in `ENTITY_SPECS` keys; custom entities must still score risk and pass through `LeakGuard`.
3. **File upload sanitization boundaries:** Dragged/uploaded binary or oversized (>50,000 chars) files must be rejected cleanly in the UI without crashing or sending unmasked content.
4. **Standalone `/api/rehydrate` with expired or missing session:** Calling `POST /api/rehydrate` with an unknown or purged `session_id` must return `replaced=0` cleanly with unresolved warnings rather than 500ing.
5. **Zero-leak compliance export guarantee:** `GET /api/audit/export` must pass `assert_no_leak` / contain only SHA-256 prefixes, counts, and regulatory framework tags—never raw secret values.

---

## Wave 1 (PR #1 — Branch: `feat/wave1-policy-files-rehydrate`)

### Task 1: Backend Custom Policy Rules Engine & `POST /api/rehydrate` Endpoint

**Files:**
- Modify: `backend/app/schemas.py`
- Modify: `backend/app/privacy/detectors.py`
- Modify: `backend/app/privacy/engine.py`
- Modify: `backend/app/privacy/risk.py`
- Modify: `backend/app/routers/privacy.py`
- Create: `backend/tests/test_wave1.py`

**Interfaces:**
- Produces:
  - `CustomRuleIn(BaseModel)`: `name: str`, `pattern: str`, `category: Literal["secret", "credential", "pii", "network"] = "secret"`, `weight: int = 25`
  - `RehydrateRequest(BaseModel)`: `text: str`, `session_id: str`
  - `RehydrateResponse(BaseModel)`: `session_id: str`, `restored_text: str`, `rehydration: RehydrateOut`
  - `SanitizeRequest.custom_rules: list[CustomRuleIn] = []`
  - `AnalyzeRequest.custom_rules: list[CustomRuleIn] = []`
  - `mask(composed_text: str, mode: str = "developer", masking_mode: str = "TAG_MODE", custom_rules: list[CustomRuleIn] | None = None) -> MaskResult`
  - `compute_risk(entities: list[Entity], composed_len: int, custom_weights: dict[str, int] | None = None) -> RiskOut`
  - `POST /api/rehydrate`

- [ ] **Step 1: Write failing tests in `backend/tests/test_wave1.py`**
  - Test custom policy rule detection (`name="CORP_SECRET"`, `pattern=r"corp_sec_[A-Za-z0-9]{8,}"`) in both `TAG_MODE` (`[[CUSTOM_CORP_SECRET_1]]`) and `SHADOW_TWIN` (`sk-shadow-canary-...`).
  - Test invalid regex or empty-matching regex (`.*`) raises HTTP 422 `INVALID_CUSTOM_RULE`.
  - Test `POST /api/rehydrate` restores placeholders/decoys from an existing `session_id` vault and returns `replaced=0` gracefully when `session_id` is missing or purged.
- [ ] **Step 2: Run `python -m pytest tests/test_wave1.py -v` and confirm failure**
- [ ] **Step 3: Implement schemas, safe custom rule compilation & masking, `compute_risk` custom weight lookup, and `POST /api/rehydrate`**
  - Prefix custom entity type keys as `CUSTOM_<NAME>` so they never collide with `ENTITY_SPECS`.
  - Validate max 10 custom rules, pattern <= 200 chars, valid regex, and `compiled.search("") is None` (rejects empty-string matching patterns).
  - Run custom rules at priority 92 in `engine.mask()` and record them in `LeakGuard`, `vault_store`, and `audit_store` identically to built-in entities.
- [ ] **Step 4: Run `python -m pytest -q` and `python scripts/smoke.py` and confirm all pass**
- [ ] **Step 5: Commit Task 1**

---

### Task 2: Wave 1 Frontend — File Drop/Download, Custom Policy Rules Drawer, Entity Inspector & Re-hydrate Panel

**Files:**
- Modify: `frontend/src/lib/api.js`
- Modify: `frontend/src/hooks/useAnalyze.js`
- Modify: `frontend/src/components/RawInputPanel.jsx`
- Modify: `frontend/src/components/SanitizedPanel.jsx`
- Modify: `frontend/src/components/ResponsePanel.jsx`
- Modify: `frontend/src/App.jsx`

**Interfaces:**
- Consumes: `custom_rules` on `POST /api/sanitize` & `POST /api/analyze`, `POST /api/rehydrate`
- Produces:
  - `rehydrateExternal(text)` in `useAnalyze.js`
  - `customRules`, `addCustomRule`, `removeCustomRule` in `useAnalyze.js`
  - Drag-and-drop / file picker (`.env`, `.py`, `.js`, `.ts`, `.json`, `.yaml`, `.yml`, `.txt`, `.log`, `.csv`) + `Download sanitized` button
  - `Entities` sub-tab in `SanitizedPanel.jsx` (shows `placeholder`, `entity_type`, `category`, `detector`, `length` — zero raw values)
  - Collapsible "Re-hydrate External Output" helper inside `ResponsePanel.jsx`

- [ ] **Step 1: Add `rehydrateText(payload)` to `frontend/src/lib/api.js` and custom rules / rehydrate actions to `useAnalyze.js`**
- [ ] **Step 2: Add drag-and-drop file upload + custom policy rule builder drawer to `RawInputPanel.jsx`**
- [ ] **Step 3: Add `Entities` inspector sub-tab and `Download` button to `SanitizedPanel.jsx`**
- [ ] **Step 4: Add external LLM output re-hydration drawer to `ResponsePanel.jsx` and wire props in `App.jsx`**
- [ ] **Step 5: Run `npm run build` and verify in live browser; commit Task 2**

---

## Wave 2 (PR #2 — Branch: `feat/wave2-compliance-selftest-proofs`)

### Task 3: Backend Regulatory Compliance Mapping, Audit Export (`GET /api/audit/export`) & Live Self-Test (`POST /api/selftest`)

**Files:**
- Modify: `backend/app/schemas.py`
- Modify: `backend/app/privacy/risk.py`
- Modify: `backend/app/routers/audit.py`
- Modify: `backend/app/routers/privacy.py`
- Create: `backend/tests/test_wave2.py`

**Interfaces:**
- Produces:
  - `RiskOut.compliance_frameworks: list[str] = []` (additive default)
  - `SelfTestProbeOut(BaseModel)`: `id: str`, `name: str`, `passed: bool`, `latency_ms: int`, `detail: str`
  - `SelfTestResponse(BaseModel)`: `passed: int`, `total: int`, `duration_ms: int`, `probes: list[SelfTestProbeOut]`
  - `GET /api/audit/export?session_id=...&format=json|markdown`
  - `POST /api/selftest`

- [ ] **Step 1: Write failing tests in `backend/tests/test_wave2.py`**
  - Test `compliance_frameworks` maps `CREDIT_CARD` -> `PCI-DSS`, `MRN`/`SSN` -> `HIPAA`, `EMAIL`/`NAME` -> `GDPR/CCPA`, `AWS_ACCESS_KEY_ID` -> `Cloud IAM`.
  - Test `GET /api/audit/export` in both `json` and `markdown` formats contains zero raw secret substrings from prior requests.
  - Test `POST /api/selftest` returns `passed == total >= 8` and every probe passes in-memory without touching session vault.
- [ ] **Step 2: Run `python -m pytest tests/test_wave2.py -v` and confirm failure**
- [ ] **Step 3: Implement regulatory framework tags, zero-leak compliance export endpoint, and 8 adversarial self-test probes**
- [ ] **Step 4: Run `python -m pytest -q` and `python scripts/smoke.py` and confirm all pass**
- [ ] **Step 5: Commit Task 3**

---

### Task 4: Wave 2 Frontend — Security Self-Test Proof Drawer, Compliance Badges, TTL Countdown & Export + Docs

**Files:**
- Modify: `frontend/src/lib/api.js`
- Modify: `frontend/src/hooks/useAnalyze.js`
- Modify: `frontend/src/components/Header.jsx`
- Modify: `frontend/src/components/StatStrip.jsx`
- Modify: `frontend/src/components/AuditLog.jsx`
- Modify: `frontend/src/App.jsx`
- Modify: `README.md`

**Interfaces:**
- Consumes: `POST /api/selftest`, `GET /api/audit/export`, `RiskOut.compliance_frameworks`, `vaultStats.ttl_remaining`

- [ ] **Step 1: Add `runSelfTest()` and `exportAudit(sessionId, format)` to `api.js` and `useAnalyze.js`**
- [ ] **Step 2: Add `Security Proof` button + live self-test results drawer/panel in `Header.jsx` / `App.jsx`**
- [ ] **Step 3: Add regulatory compliance framework pills, live vault TTL remaining display, and `Export Certificate` button to `StatStrip.jsx` and `AuditLog.jsx`**
- [ ] **Step 4: Update `README.md` with Wave 1 & Wave 2 capabilities and API routes**
- [ ] **Step 5: Run `npm run build`, `python -m pytest -q`, `python scripts/smoke.py`, and browser verification; commit Task 4**
