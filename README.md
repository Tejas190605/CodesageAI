# CodeSage AI — Pull Request Review & Repository Intelligence

CodeSage AI automates GitHub pull request code reviews using webhook HMAC SHA-256 verification, deterministic security/quality policy checks, and Google Gemini 2.5 Flash structured analysis, paired with a Next.js 16 dashboard for reviewing findings, jobs, policies, and audit logs.


## Live Demo & Screenshots

- **Live Application:** [https://frontend-eta-seven-m7bx9umj7l.vercel.app](https://frontend-eta-seven-m7bx9umj7l.vercel.app)
- **Demo Access:** Interactive PR Review Explorer (`Launch Demo Reviewer Session`) with **25 PR scenarios across 5 repositories**, live AST + policy rule evaluation (`POST /api/auth/demo/analyze`), and Original vs. Recommended Remediation comparison

![CodeSage AI Desktop Overview](docs/screenshots/01-overview.png)

<details>
<summary>Mobile Responsive View</summary>

![CodeSage AI Mobile View](docs/screenshots/02-mobile-view.png)

</details>

---

## Implemented Capabilities

- **Signed Webhook Processing (`backend/app/routes/github_webhooks.py`):** Validates `X-Hub-Signature-256` HMAC signatures and deduplicates GitHub delivery IDs before queueing review jobs.
- **Structured AI & Deterministic Policy Review (`backend/app/services/ai_review.py`, `policy_engine.py`):** Combines Gemini 2.5 Flash (`google-genai`) structured findings with deterministic rules for debug code, secret patterns, dependency changes, and missing test coverage (`.codesage.yml` + repository overrides).
- **Inline & Summary GitHub Publishing (`backend/app/services/github_review_publisher.py`):** Sanitizes finding paths against changed PR files and posts line-level review comments or summary comments via the GitHub REST API.
- **Authentication, RBAC & Audit Logging (`backend/app/security/jwt_auth.py`, `routes/auth.py`):** Fail-closed JWT/HttpOnly-cookie authentication (`ALLOW_DEV_AUTH_BYPASS=false` by default), GitHub OAuth with signed `state` CSRF checks, `admin`/`member` role checks, and recursive key redaction in audit logs.
- **Next.js 16 Developer Dashboard (`frontend/src/app/`):** 15 App Router pages covering dashboard metrics, repositories, pull request reviews, code search, policies, analytics, audit logs, job queue, AI provider status, installations, and profile/login.

> **Current Prototype Boundaries:** Background jobs execute via FastAPI's in-process `asyncio.Queue` (`worker.py`), repository indexing (`repository_indexer.py`) currently stores deterministic 768-dim SHA-256 fallback vectors in JSON columns, and the OpenAI/Anthropic provider classes (`llm_providers/`) are experimental stubs (`health_check() == False`). See [docs/TECHNICAL_OVERVIEW.md](docs/TECHNICAL_OVERVIEW.md) for details.

---

## Architecture

```mermaid
flowchart TD
    GH["GitHub Webhook / REST API"] -->|HMAC SHA-256| API["FastAPI Backend (app/main.py)"]
    API --> DB["SQLite (Default) or PostgreSQL (Alembic 001-007)"]
    API --> Q["In-Process asyncio.Queue (app/worker.py)"]
    Q --> POL["Deterministic Policy Engine"]
    Q --> GEM["Gemini 2.5 Flash (google-genai)"]
    POL --> PUB["GitHub Review Publisher"]
    GEM --> PUB
    PUB -->|PR Review / Comments| GH
    UI["Next.js 16 Dashboard"] <-->|REST + JWT / Cookie| API
```

---

## Technology Stack

- **Backend:** Python 3.12+, FastAPI, Uvicorn, SQLAlchemy 2.0, Alembic (`001`–`007`), PyJWT, PyYAML, `google-genai`, Prometheus client
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, `lucide-react`
- **Testing & CI:** Pytest, ESLint, Next.js production build, GitHub Actions

---

## Quick Start (Windows PowerShell — Native Local Setup)

SQLite (`sqlite:///./codesage.db`) works out-of-the-box for local development without Docker or PostgreSQL.

### 1. Clone and Copy Environment Templates

```powershell
git clone https://github.com/Tejas190605/CodesageAI.git
cd CodesageAI
Copy-Item .env.example .env
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.local.example frontend\.env.local
```

### 2. Backend Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
python -m alembic upgrade head
python -m uvicorn app.main:app --reload --port 8000
```

### 3. Frontend Setup (New Terminal)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`. Note: protected `/api/*` routes return `401` until signed in via GitHub OAuth (or `ALLOW_DEV_AUTH_BYPASS=true` in local `ENVIRONMENT=development` `.env`).

---

## Environment Variables

| Variable | Scope | Default / Purpose |
|---|---|---|
| `GEMINI_API_KEY` | Backend (Required) | Google Gemini API key for PR review generation |
| `GITHUB_TOKEN` | Backend (Required) | GitHub API token (fallback when GitHub App PEM is unset) |
| `GITHUB_WEBHOOK_SECRET` | Backend (Required) | HMAC SHA-256 secret for `/webhook` verification |
| `DATABASE_URL` | Backend | `sqlite:///./codesage.db` locally or PostgreSQL URI in deployment |
| `JWT_SECRET_KEY` | Backend | Signing key for JWT/OAuth state (must be overridden in `production`) |
| `ENVIRONMENT` | Backend | `development` or `production` |
| `ALLOW_DEV_AUTH_BYPASS` | Backend | `false` (only enable in local `development` if testing without OAuth) |
| `GITHUB_CLIENT_ID` / `_SECRET` | Backend (Optional) | Enables GitHub OAuth 2.0 login flow |
| `NEXT_PUBLIC_API_BASE_URL` | Frontend | Backend base URL (e.g. `http://127.0.0.1:8000`) |

---

## Testing & Verification

```powershell
# Backend tests and bytecode check
cd backend
.\venv\Scripts\python.exe -m pytest -q
.\venv\Scripts\python.exe -m compileall app

# Frontend lint, typecheck, and production build
cd ..\frontend
npm run lint
npx tsc --noEmit
npm run build
```

---

## Supporting Documentation

- [Technical Overview](docs/TECHNICAL_OVERVIEW.md) — Implemented vs. stub components and security controls
- [Architecture Notes](docs/ARCHITECTURE.md) — System design notes
- [API Reference](docs/API.md) — REST endpoints and webhook specs
- [Local Development](docs/LOCAL_DEVELOPMENT.md) — Additional setup notes
- [Security Policy](SECURITY.md) — Security reporting guidelines