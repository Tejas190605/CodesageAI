# CodeSage AI — Technical Overview

This document describes the verified implemented architecture, pipeline, security boundaries, and current experimental/stub boundaries of **CodeSage AI**.

---

## 1. System Architecture

```mermaid
flowchart TD
    GH["GitHub Pull Request / Webhook"] -->|HMAC SHA-256 POST /webhook| API["FastAPI Backend (app/main.py)"]
    API -->|Delivery ID Dedup| DB["SQLite (Default) or PostgreSQL (SQLAlchemy + Alembic 001-007)"]
    API -->|Enqueue Job| Q["In-Process asyncio.Queue (app/worker.py)"]
    Q --> W["Async Review Worker"]
    W -->|Fetch PR Metadata & Changed Files| GH
    W -->|Retrieve Code Chunks| RAG["AST/Regex Chunker + Hybrid Search (JSON Vectors)"]
    W -->|Deterministic Checks| POL["Policy Engine (.codesage.yml + Built-in Rules)"]
    W -->|Structured PR Review| GEM["Google Gemini 2.5 Flash (google-genai)"]
    W -->|Publish Inline/Summary Review| GH
    UI["Next.js 16 Dashboard (React 19, TypeScript)"] <-->|REST + JWT / HttpOnly Cookie| API
```

---

## 2. Implemented vs. Experimental/Stub Components

| Component | Current Implementation Status | Notes |
|---|---|---|
| **PR Webhook & HMAC Verification** | **Implemented** | `backend/app/security/github_signature.py` verifies `X-Hub-Signature-256`; `delivery_tracker.py` prevents duplicate webhook delivery processing. |
| **Gemini Structured Review** | **Implemented** | `backend/app/services/ai_review.py` calls `google-genai` (`gemini-2.5-flash`) with a Pydantic `StructuredReview` schema and `tenacity` retries. |
| **Deterministic Policy Engine** | **Implemented** | `policy_engine.py` and `review_rules/` check debug statements, hardcoded secrets patterns, dependency edits, and missing test changes with `.codesage.yml` precedence. |
| **GitHub Review Publisher** | **Implemented** | `github_review_publisher.py` maps findings to canonical PR diff lines via `sanitize_file_path` and posts reviews/comments via `github_service.py`. |
| **JWT & GitHub OAuth Auth** | **Implemented** | `jwt_auth.py` enforces Bearer JWT or HttpOnly `codesage_session` cookies; `auth.py` validates signed OAuth `state` parameters. |
| **Background Queue** | **In-Memory `asyncio.Queue`** | `queue_service.py` dispatches jobs to FastAPI's in-process `asyncio.Queue` (persisted in `review_jobs`). `arq` is listed in `requirements.txt` as an optional dependency but is not wired as a standalone Redis worker. |
| **Repository Indexing & Vector Search** | **Local Deterministic Fallback** | `code_chunker.py` chunks source files cleanly, while `repository_indexer.py` currently generates deterministic 768-dim SHA-256 fallback vectors stored in `sa.JSON` (`CodeChunk.embedding`), searched in Python (`semantic_search.py`). |
| **OpenAI & Anthropic Providers** | **Experimental Stubs** | `openai_provider.py` and `claude_provider.py` return `health_check() == False` placeholder adapters and are not invoked by `worker.py`. |
| **AI Benchmark Evaluations** | **Synthetic Sample** | `/api/ai/evaluations` returns stored evaluation runs or a labeled sample baseline when no runs exist. |

---

## 3. Security & Privacy Controls

- **Fail-Closed API Auth:** Protected `/api/*` endpoints require a valid JWT via `Authorization: Bearer` or `codesage_session` cookie (`ALLOW_DEV_AUTH_BYPASS=false` by default).
- **Production Secret Guard:** `config.py` rejects starting in `ENVIRONMENT=production` with the default placeholder `JWT_SECRET_KEY`.
- **RBAC:** Destructive/config operations (`DELETE /api/jobs/{job_id}`, `PUT /api/policies/repositories/{owner}/{repo}`, `DELETE /api/repositories/{owner}/{repo}/index`, `POST /api/ai/evaluations/run`) require `admin` role.
- **Audit Redaction:** `audit_service.py` recursively masks keys containing `token`, `secret`, `api_key`, `password`, and `authorization`.
- **Path Sanitization:** `diff_utils.sanitize_file_path` canonicalizes finding paths against PR changed files before rendering inline comments.
