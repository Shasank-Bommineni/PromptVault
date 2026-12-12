"""Self-contained real-HTTP smoke test against a live uvicorn instance in Demo Mode."""

from __future__ import annotations

import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
BASE_URL = "http://127.0.0.1:8011"

sys.path.insert(0, str(BACKEND_DIR))
from app.samples import SAMPLES_BY_ID  # noqa: E402


def _http_json(method: str, path: str, body: dict | None = None) -> tuple[int, dict]:
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json"} if body is not None else {}
    req = urllib.request.Request(f"{BASE_URL}{path}", data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8")
        return err.code, json.loads(raw)


def _wait_for_health(timeout_s: float = 30.0) -> None:
    deadline = time.monotonic() + timeout_s
    while time.monotonic() < deadline:
        try:
            code, body = _http_json("GET", "/api/health")
            if code == 200 and body.get("status") == "ok":
                return
        except Exception:
            time.sleep(0.3)
    raise RuntimeError("Uvicorn smoke instance failed health check within 30s.")


def main() -> int:
    env = os.environ.copy()
    env["PROMPTVAULT_DEMO_MODE"] = "1"
    env["GEMINI_API_KEY"] = ""

    proc = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "app.main:app",
            "--host",
            "127.0.0.1",
            "--port",
            "8011",
        ],
        cwd=str(BACKEND_DIR),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )

    results: list[tuple[str, bool, str]] = []
    session_id = "smoke-session-01"

    try:
        _wait_for_health(30.0)

        # 1. GET /api/health
        code, body = _http_json("GET", "/api/health")
        ok = code == 200 and body.get("status") == "ok"
        results.append(("1. GET /api/health", ok, f"status={code}"))

        # 2. POST /api/sanitize (aws sample, developer)
        code, body = _http_json(
            "POST",
            "/api/sanitize",
            {
                "text": SAMPLES_BY_ID["aws_config"]["text"],
                "mode": "developer",
                "instruction": "",
            },
        )
        san_text = body.get("sanitized_text", "")
        ok = (
            code == 200
            and "[[AWS_ACCESS_KEY_ID_1]]" in san_text
            and "AKIA4T7Q2LMN7XZP3R6W" not in san_text
            and body.get("risk", {}).get("score", 0) >= 50
        )
        results.append(("2. POST /api/sanitize (aws)", ok, f"score={body.get('risk', {}).get('score')}"))

        # 3. POST /api/analyze (aws sample, fix_code)
        code, body = _http_json(
            "POST",
            "/api/analyze",
            {
                "text": SAMPLES_BY_ID["aws_config"]["text"],
                "mode": "developer",
                "task": "fix_code",
                "instruction": "",
                "session_id": session_id,
            },
        )
        raw_resp = body.get("raw_response_text", "")
        restored_resp = body.get("restored_response_text", "")
        ok = (
            code == 200
            and "[[AWS_SECRET_ACCESS_KEY" in raw_resp
            and "wJalrXUtn" not in raw_resp
            and "wJalrXUtn" in restored_resp
            and body.get("leak_guard", {}).get("passed") is True
        )
        results.append(("3. POST /api/analyze (aws)", ok, f"replaced={body.get('rehydration', {}).get('replaced')}"))

        # 4. POST /api/analyze (patient sample, enterprise)
        code, body = _http_json(
            "POST",
            "/api/analyze",
            {
                "text": SAMPLES_BY_ID["patient_record"]["text"],
                "mode": "enterprise",
                "task": "review",
                "instruction": "",
                "session_id": session_id,
            },
        )
        ent_types = {e.get("entity_type") for e in body.get("entities", [])}
        ok = (
            code == 200
            and {"EMAIL", "SSN", "CREDIT_CARD", "NAME", "AADHAAR"}.issubset(ent_types)
            and "4111 1111 1111 1111" in body.get("restored_response_text", "")
        )
        results.append(("4. POST /api/analyze (patient)", ok, f"types={len(ent_types)}"))

        # 5. GET /api/audit
        code, body = _http_json("GET", f"/api/audit?limit=50&session_id={session_id}")
        rows = body.get("rows", [])
        dumped = json.dumps(rows)
        forbidden = ("AKIA4T7Q", "wJalrXUtn", "527-84-1936", "4111 1111")
        ok = code == 200 and len(rows) >= 5 and not any(s in dumped for s in forbidden)
        results.append(("5. GET /api/audit", ok, f"rows={len(rows)}"))

        # 6. POST /api/vault/purge
        code, body = _http_json("POST", "/api/vault/purge", {"session_id": session_id})
        ok = code == 200 and body.get("purged", 0) >= 1
        results.append(("6. POST /api/vault/purge", ok, f"purged={body.get('purged')}"))

        # 7. POST /api/analyze empty -> 422 EMPTY_TEXT
        code, body = _http_json(
            "POST",
            "/api/analyze",
            {"text": "", "mode": "developer", "task": "explain"},
        )
        ok = code == 422 and body.get("error", {}).get("code") == "EMPTY_TEXT"
        results.append(("7. POST /api/analyze (empty)", ok, f"code={body.get('error', {}).get('code')}"))

    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait(timeout=5)

    print(f"{'CHECK':<34} {'STATUS':<8} DETAIL")
    print("-" * 64)
    passed = 0
    for name, ok, detail in results:
        status = "PASS" if ok else "FAIL"
        if ok:
            passed += 1
        print(f"{name:<34} {status:<8} {detail}")
    print("-" * 64)
    print(f"SMOKE TEST: {passed}/{len(results)} PASSED")

    return 0 if passed == 7 else 1


if __name__ == "__main__":
    raise SystemExit(main())
