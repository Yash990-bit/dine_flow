# DineFlow AI

DineFlow AI is a multi-tenant restaurant operations platform that turns physical menu photos and multi-page PDFs into structured, editable dish catalogs, and lets restaurant teams run natural-language menu audits and bulk updates through an AI assistant that **cannot modify live data without explicit Owner approval**.

It is designed around **write safety and auditability** rather than autonomous speed: AI extractions land in a reviewable draft ledger, and every AI-proposed mutation stages a before/after diff that requires a one-time signed approval grant before touching live menus.

---

## System Boundaries

### What DineFlow Owns
- **Menu Catalogs & Multi-Tenancy**: Restaurant workspaces, `DRAFT` / `PUBLISHED` / `ARCHIVED` menus, categories, dishes, variants, and `OWNER` / `MANAGER` / `STAFF` role enforcement.
- **Async Menu Digitization**: File validation (magic bytes, size, decompression-bomb checks), background batching, and structured extraction into a human-reviewable draft.
- **Approval-Gated AI Operations**: Natural-language lookups, duplicate detection, and staged write proposals with explicit expiration and audit trails.

### External Dependencies & Trust Assumptions
- **PostgreSQL 16**: Source of truth for users, restaurants, menus, extraction jobs, approval requests, and LangGraph checkpoints.
- **Redis 7**: Session store, tenant-scoped analytics cache, rate-limiting counters, and the ARQ job queue.
- **Groq API**: Vision and chat inference (`qwen/qwen3.8-27b`). Treated as untrusted external output—all model responses are schema-validated before persistence.
- **Storage**: Local filesystem in development, S3-compatible object storage in production.

### Explicit Non-Goals
- Does **not** process customer orders, payments, or POS hardware integrations.
- Does **not** perform real-time streaming ingestion; menu digitization is an asynchronous batch job.
- Does **not** allow the AI agent to execute unapproved database writes.

---

## Architecture at a Human Scale

1. **Ingress (`apps/web` → `services/api`)**:  
   Next.js 15 App Router communicates with FastAPI over HTTPS using `HttpOnly` HMAC-SHA256 session cookies. Menu uploads are validated synchronously and enqueued into Redis via ARQ.
2. **Core Processing (`services/api` + `services/mcp-server`)**:  
   - **ARQ Extraction Worker** pulls queued jobs from Redis, runs vision extraction in page batches, and saves a validated draft (`NEEDS_REVIEW`).  
   - **LangGraph Operations Agent** routes user requests through a 13-node `StateGraph`. Read operations call the custom Python **MCP Server** (`services/mcp-server`, Streamable HTTP) using short-lived HMAC-scoped JWTs. Write proposals trigger an `interrupt()` and create a pending `ApprovalRequest`.
3. **Persistence & Egress**:  
   Approved writes issue a one-time `ApprovalGrantToken` (ensuring **idempotency**—repeated requests cannot re-execute the same write), apply the change transactionally in PostgreSQL, invalidate tenant Redis caches, and return the updated state.

---

## Getting Started (Clean Machine)

### Prerequisites
- **Node.js 22+** & **pnpm 10+**
- **Python 3.12+** & **uv**
- **Docker** (for PostgreSQL 16 and Redis 7)

### 1. Environment & Infrastructure
```bash
cp .env.example .env
# Set DATABASE_URL, REDIS_URL, GROQ_API_KEY, and auth secrets in .env
docker compose up -d postgres redis
```

### 2. Backend API (`services/api`)
```bash
cd services/api
uv sync --frozen
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --port 8000
```

### 3. Background Extraction Worker (`services/api`)
Required to process uploaded menu photos and PDFs (`QUEUED` → `NEEDS_REVIEW`):
```bash
cd services/api
uv run arq app.workers.extraction_worker.WorkerSettings
```

### 4. MCP Server (`services/mcp-server`)
Required for AI Operations Assistant tool execution:
```bash
cd services/mcp-server
uv sync --frozen
uv run uvicorn app.server:app --port 8001
```

### 5. Frontend (`apps/web`)
```bash
cd apps/web
pnpm install --frozen-lockfile
pnpm dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Operational Reality

### Failure Modes
- **ARQ worker offline**: Menu uploads succeed and return `202`, but jobs remain in `QUEUED` until `extraction_worker.WorkerSettings` is running.
- **Malformed or rate-limited AI output**: Extraction jobs transition to `FAILED` or `PARTIALLY_COMPLETED` with an error message and can be retried from `/menu-extractions` without re-uploading files.
- **Redis unavailable**: Sessions, rate limiting, and analytics caching fail closed rather than silently bypassing auth.

### Observability & Security
- **Logging**: Structured JSON logs (`dineflow.http`, `dineflow.worker`) with `request_id` correlation and secret redaction. *(Gap: OpenTelemetry tracing and Prometheus metrics are not yet wired.)*
- **Auth & Isolation**: Argon2id password hashing, session rotation on login, and strict `restaurant_id` scoping on every query and MCP tool call.

### AI Guardrails & Limits
- **What it handles well**: Printed menus in standard layouts (extracting categories, dish names, and prices).
- **What it cannot do reliably**: Handwritten, heavily skewed, or low-contrast prices—these are flagged with `needs_review` / `PRICE_UNREADABLE` for manual correction.
- **Evaluation**: Red-team prompt-injection tests (`tests/test_red_team.py`) and AI security evals (`tests/test_ai_security_eval.py`) run in CI.

---

## Verification

| Suite | Command | What It Verifies |
| :--- | :--- | :--- |
| **Frontend** | `cd apps/web && pnpm typecheck && pnpm lint && pnpm test` | TypeScript, ESLint, 8 Vitest suites |
| **Backend API** | `cd services/api && uv run pytest -v` | Unit, integration, red-team, AI security |
| **MCP Server** | `cd services/mcp-server && uv run pytest -v` | MCP server & tool contracts |
| **Security Gates** | `pnpm audit --audit-level=high` & `uv run bandit -r app -ll` | Dependency & SAST checks |

---

## Things I'd Fix Next
1. Add OpenTelemetry tracing across Next.js → FastAPI → ARQ → MCP Server to pinpoint slow Groq or DB spans.
2. Wire full Playwright E2E tests in CI against ephemeral Postgres and Redis containers.
3. Stream LangGraph assistant responses over SSE instead of waiting for the full turn to complete.
