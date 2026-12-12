"""Single source of truth for PromptVault preset leak samples."""

from __future__ import annotations

SAMPLES: list[dict[str, str]] = [
    {
        "id": "aws_config",
        "title": "Leaked AWS + Postgres Config",
        "subtitle": "Env file with 9 live credentials",
        "mode": "developer",
        "text": (
            "# .env.production  (leaked from a CI artifact)\n"
            "AWS_ACCESS_KEY_ID=AKIA4T7Q2LMN7XZP3R6W\n"
            "AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY\n"
            "GEMINI_API_KEY=AIzaSyD-4Xk9mQ2vT7pL0rB8nW3cY6hJ1sK5eZ8\n"
            "DATABASE_URL=postgresql://admin:Sup3rS3cret!2024@db-prod-01.corp.internal:5432/payments\n"
            "MONGO_URI=mongodb+srv://svc_ledger:Ld9xQ2pR7@cluster0.ab12cd.mongodb.net/ledger\n"
            "REDIS_URL=redis://default:r3d1sP4ss@10.42.7.19:6379/0\n"
            "JWT_SECRET=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9."
            "eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ."
            "SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c\n"
            "SLACK_BOT_TOKEN=xoxb-2847193756-4718293756-AbCdEfGhIjKlMnOpQrStUvWx\n"
            "GITHUB_TOKEN=ghp_9fK2mQ7xT4bL1nR8vW3cY6hJ0sP5eZ2dU4aF7\n"
            "STRIPE_SECRET_KEY=sk_live_51NxAbCdEfGhIjKlMnOpQrStUvWxYz0123456789\n"
            "PRIVATE_HOST=10.42.7.19\n"
            "\n"
            "def connect():\n"
            '    return psycopg2.connect(os.environ["DATABASE_URL"])'
        ),
    },
    {
        "id": "patient_record",
        "title": "Patient Medical & Finance Record",
        "subtitle": "HIPAA/PCI heavy intake form",
        "mode": "enterprise",
        "text": (
            "PATIENT INTAKE FORM - St. Aurelia Medical Center\n"
            "Patient Name: Margaret Ellison-Hargrove\n"
            "MRN: MRN-4471982\n"
            "Date of Birth: 03/14/1968\n"
            "Address: 1428 Wren Hollow Lane, Apt 7B, Naperville, IL 60540\n"
            "Phone: +1 (630) 555-0142\n"
            "Email: margaret.hargrove68@gmail.com\n"
            "SSN: 527-84-1936\n"
            "Aadhaar: 4321 8765 2109\n"
            "PAN: ABMPE4471K\n"
            "Account Number: 8842190573\n"
            "Card on file: 4111 1111 1111 1111 (exp 09/27, CVV 481)\n"
            "Primary care notes: patient reports intermittent chest tightness; referred to cardiology.\n"
            "Billing contact: margaret.hargrove68@gmail.com / +1 630 555 0142\n"
            "Notes: SSN verified on 02/11/2024."
        ),
    },
    {
        "id": "startup_commit",
        "title": "Startup Commit with Hardcoded Secrets",
        "subtitle": "Source file with SDK keys",
        "mode": "developer",
        "text": (
            'const openai = new OpenAI({ apiKey: "sk-proj-4fT9mQ2xL7bR1nW8cY3hJ6sP0eZ5dK2vU4aF7gH1jM9" });\n'
            'const stripe = require("stripe")("sk_live_51NxAbCdEfGhIjKlMnOpQrStUvWxYz0123456789");\n'
            'const db = await MongoClient.connect("mongodb+srv://svc_ledger:Ld9xQ2pR7@cluster0.ab12cd.mongodb.net/ledger");\n'
            'const authHeader = "Bearer abcdef1234567890abcdef1234567890";\n'
            "// internal admin console: http://10.42.7.19:8080/admin"
        ),
    },
]

SAMPLES_BY_ID: dict[str, dict[str, str]] = {s["id"]: s for s in SAMPLES}
