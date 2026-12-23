# DineFlow AI

**The Intelligent Operating System for Restaurants.**

DineFlow AI is an Agentic AI restaurant operations SaaS platform combining Next.js App Router, FastAPI + SQLAlchemy 2.x + PostgreSQL, Redis, LangGraph + Groq (`qwen/qwen3.8-27b`), and a custom Python MCP Server.

## Architecture Documentation
- [Product Requirements](docs/PRODUCT_REQUIREMENTS.md)
- [System Architecture](docs/SYSTEM_ARCHITECTURE.md)
- [Database Design](docs/DATABASE_DESIGN.md)
- [Agent & MCP Design](docs/AGENT_AND_MCP_DESIGN.md)
- [Implementation Roadmap](docs/IMPLEMENTATION_ROADMAP.md)
- [Phase 3 Implementation](docs/PHASE_3_IMPLEMENTATION.md)
- [Phase 4 Implementation](docs/PHASE_4_IMPLEMENTATION.md)
- [Phase 5 Implementation](docs/PHASE_5_IMPLEMENTATION.md)
- [Phase 6 Implementation](docs/PHASE_6_IMPLEMENTATION.md)
- [Phase 7 Implementation](docs/PHASE_7_IMPLEMENTATION.md)
- [Phase 8 Implementation](docs/PHASE_8_IMPLEMENTATION.md)
- [Phase 9 Implementation](docs/PHASE_9_IMPLEMENTATION.md)
- [Security Threat Model](docs/SECURITY_THREAT_MODEL.md)
- [Security Hardening](docs/SECURITY_HARDENING.md)

## Implemented Features (Through Phase 7)
- **Authentication & RBAC**: Argon2id password hashing, Redis-backed `HttpOnly` sessions, and `OWNER` / `MANAGER` / `STAFF` role enforcement.
- **Multi-Tenant Restaurant Management**: Restaurant onboarding, profile settings, active restaurant switcher, and strict `restaurant_id` isolation.
- **Menu, Category, Item & Variant Management**: Full CRUD, `DRAFT`/`PUBLISHED`/`ARCHIVED` menu lifecycle, transactional category reordering, `Decimal` pricing, availability toggles, search, filtering, pagination, and audit logging.
- **AI Menu Digitization (Groq Vision `qwen/qwen3.8-27b`)**: Multi-image & PDF upload, private file storage, 3-page batching via ARQ worker, Pydantic validation, split-pane human review UI, and transactional `DRAFT` menu import.
- **LangGraph Restaurant Operations Agent**: Stateful `StateGraph` with conditional routing, duplicate/category/extraction analysis, persisted `AgentConversation` / `AgentExecution` history, and Assistant UI.
- **Custom MCP Server & Client (`services/mcp-server`)**: Official Python MCP SDK (`mcp==1.30.0`) over Streamable HTTP exposing 15 restaurant/menu/analytics tools, HMAC-signed scoped context tokens, origin validation, `ContextVar` isolation, and `langchain-mcp-adapters` LangGraph integration.
- **Human-in-the-Loop Approval & MCP Write Execution**: LangGraph `interrupt()`/`Command(resume=...)` workflows, `ActionProposal` payload hashing, `ApprovalRequest` state machine, one-time signed `ApprovalGrantToken` consumption, and `/approvals` inbox & detail UI.
- **Advanced Analytics & Redis Caching**: Server-side PostgreSQL aggregations, composite indexes (`0006`), tenant-scoped Redis caching with post-commit invalidation, MCP analytics parity, 10k-item benchmark script, and `/analytics` Recharts dashboard.
- **Security Hardening & Verification (Phase 9)**: STRIDE threat model, HTTP security headers & Next.js CSP, HMAC-SHA256 session hashing & rotation, Redis/in-memory rate limiting, log redaction, Bandit/pip-audit/pnpm-audit scans, red-team & AI security evaluation suites, E2E tests, and GitHub Actions CI/security gates.

## Quick Start (Local Development)

1. Copy `.env.example` to `.env` and set your local secrets.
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

## Testing
- Backend (`services/api`): `cd services/api && uv run pytest -v`
- Frontend (`apps/web`): `cd apps/web && pnpm test && pnpm typecheck && pnpm lint`
