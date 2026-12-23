# DineFlow AI

**The Intelligent Operating System for Restaurants.**

DineFlow AI is an Agentic AI restaurant operations SaaS platform combining Next.js App Router, FastAPI + SQLAlchemy 2.x + PostgreSQL, Redis, LangGraph + Groq (`qwen/qwen3.8-27b`), and a custom Python MCP Server over Streamable HTTP.

## Architecture Overview

```mermaid
flowchart LR
    Browser["Next.js Web (apps/web)"] -->|HTTPS + HttpOnly Cookie| API["FastAPI Backend (services/api)"]
    API -->|SQLAlchemy 2.x| PG[("PostgreSQL 16 + Checkpoints")]
    API -->|Cache / Sessions / Rate Limit / ARQ| Redis[("Redis 7")]
    Worker["ARQ Extraction Worker"] -->|Jobs| Redis
    Worker -->|Read/Write| Storage["Private Storage (Local / S3)"]
    API -->|Read/Write| Storage
    API -->|Groq Vision & Chat: qwen/qwen3.8-27b| Groq["Groq API"]
    API -->|LangGraph MCP Client + HMAC JWT| MCP["MCP Server (services/mcp-server)"]
    MCP -->|Internal API + ApprovalGrant| API
```

## Implemented Capabilities (Phases 1–10)
- **Authentication & RBAC**: Argon2id password hashing, HMAC-SHA256 Redis sessions, session rotation on login, and `OWNER` / `MANAGER` / `STAFF` role enforcement.
- **Multi-Tenant Restaurant & Menu Management**: Restaurant onboarding, active restaurant switcher, `DRAFT`/`PUBLISHED`/`ARCHIVED` menus, categories, items, variants, and audit logs.
- **AI Menu Digitization (`qwen/qwen3.8-27b`)**: Multi-image & PDF upload, magic-byte/decompression-bomb validation, ARQ background batching, split-pane human review, and transactional `DRAFT` menu import.
- **LangGraph Operations Agent & Custom MCP Server**: 13-node `StateGraph`, 15 Streamable HTTP MCP tools (`services/mcp-server`), HMAC scoped JWTs, and human-in-the-loop `interrupt()`/`Command(resume=...)` with one-time `ApprovalGrantToken` write execution.
- **Analytics & Performance**: Server-side PostgreSQL aggregations, composite indexes (`0006`), tenant-scoped Redis caching with post-commit invalidation, 10,000-item benchmark script, and `/analytics` Recharts dashboard.
- **Production Hardening & CI/CD**: Security headers, Next.js CSP, rate limiting, log redaction, S3 storage abstraction, non-root `docker-compose.prod.yml`, Bandit/pip-audit/pnpm-audit/red-team/E2E suites, and GitHub Actions CI/CD workflows.

## Local Development

1. Copy `.env.example` to `.env` and configure local secrets.
2. Start PostgreSQL and Redis:
   ```bash
   docker compose up -d postgres redis
   ```
3. Run FastAPI migrations & API server:
   ```bash
   cd services/api
   uv sync
   uv run alembic upgrade head
   uv run uvicorn app.main:app --reload --port 8000
   ```
4. Run Next.js frontend:
   ```bash
   cd apps/web
   pnpm install
   pnpm dev
   ```

## Production Docker Compose
Validate and deploy using `docker-compose.prod.yml`:
```bash
docker compose -f docker-compose.prod.yml config --quiet
docker compose -f docker-compose.prod.yml run --rm migrate
docker compose -f docker-compose.prod.yml up -d
```

## Testing & Security Verification
- **Backend (`services/api`)**: `cd services/api && uv run pytest -v` (39 tests including red-team, E2E, and AI eval)
- **MCP Server (`services/mcp-server`)**: `cd services/mcp-server && uv run pytest -v` (3 tests)
- **Frontend (`apps/web`)**: `cd apps/web && pnpm typecheck && pnpm lint && pnpm test && pnpm build`
- **Optional Live Groq Smoke Test**: `cd services/api && GROQ_API_KEY=... uv run python -m scripts.smoke_test_groq`

## Known Limitations
- `qwen/qwen3.8-27b` is a Preview model on Groq; production deployments should monitor Groq model status and quota.
- Live PostgreSQL/Redis/Groq/Docker image build verification requires a running Docker daemon and valid `GROQ_API_KEY`.
