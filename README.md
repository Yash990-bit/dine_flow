# DineFlow AI

> **Turn physical restaurant menus into verified live operations.**  
> Multi-restaurant AI operations platform built with Next.js App Router, FastAPI, PostgreSQL, Redis, LangGraph, and a custom Streamable HTTP MCP Server.

![Next.js](https://img.shields.io/badge/Next.js-15-black?style=flat-square)
![FastAPI](https://img.shields.io/badge/FastAPI-Python%203.12%2B-009688?style=flat-square)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?style=flat-square)
![Redis](https://img.shields.io/badge/Redis-7-DC382D?style=flat-square)
![LangGraph](https://img.shields.io/badge/LangGraph-Agentic%20AI-c4622d?style=flat-square)

---

## Key Features

- **AI Menu Digitization (Photo & Multi-Page PDF)**: Upload menu images (PNG, JPG, WebP, AVIF) or PDFs. Background ARQ workers extract categories, dishes, dietary labels, and prices into a paginated review table before saving as a draft menu.
- **Human-in-the-Loop AI Operations Assistant**: Ask the assistant to check available items, detect duplicate dishes, summarize menu stats, or propose price updates. Every write action stages an approval request with a clear before/after diff—nothing touches live menus without Owner sign-off.
- **Multi-Restaurant Workspaces & Roles**: Manage multiple restaurant locations (`OWNER`, `MANAGER`, `STAFF`), switch active restaurant context from the sidebar, and configure currency and timezone in an in-place settings modal.
- **Operational Analytics**: Live metrics for menus, dish availability, price distributions, AI extraction jobs, and approval activity with date-range and status filters.
- **Security & Production Hardening**: Argon2id password hashing, HttpOnly HMAC-SHA256 Redis sessions, scoped JWTs for MCP tool calls, one-time `ApprovalGrantToken` execution, rate limiting, CSP headers, and CI security gates.

---

## Architecture Overview

```mermaid
flowchart LR
    Browser["Next.js Web (apps/web)"] -->|HTTPS + HttpOnly Cookie| API["FastAPI Backend (services/api)"]
    API -->|SQLAlchemy 2.x| PG[("PostgreSQL 16 + Checkpoints")]
    API -->|Cache / Sessions / Rate Limit / ARQ| Redis[("Redis 7")]
    Worker["ARQ Extraction Worker"] -->|Jobs| Redis
    Worker -->|Read/Write| Storage["Private Storage (Local / S3)"]
    API -->|Read/Write| Storage
    API -->|Groq Vision & Chat| Groq["Groq API"]
    API -->|LangGraph MCP Client + HMAC JWT| MCP["MCP Server (services/mcp-server)"]
    MCP -->|Internal API + ApprovalGrant| API
```

---

## Repository Structure

```text
DineFlow/
├── apps/web/                 # Next.js 15 frontend (landing page, dashboard, modals, Vitest)
├── services/api/             # FastAPI backend, SQLAlchemy models, Alembic, ARQ worker, LangGraph
├── services/mcp-server/      # Custom Python MCP server (15 Streamable HTTP tools)
├── docs/                     # Product requirements & system architecture docs
├── .github/workflows/        # CI, Security Gates (Bandit, pip-audit, pnpm audit), and CD
└── docker-compose.prod.yml   # Production container orchestration
```

---

## Local Development

### 1. Environment & Infrastructure
Copy `.env.example` to `.env` and configure your database, Redis, Groq API key, and auth secrets.

```bash
docker compose up -d postgres redis
```

### 2. Backend API (`services/api`)
```bash
cd services/api
uv sync
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --port 8000
```

### 3. Background Menu Extraction Worker (`services/api`)
Required for processing uploaded menu photos and PDFs (`QUEUED` → `NEEDS_REVIEW`):
```bash
cd services/api
uv run arq app.workers.extraction_worker.WorkerSettings
```

### 4. MCP Server (`services/mcp-server`)
Required for AI Operations Assistant tool execution:
```bash
cd services/mcp-server
uv sync
uv run uvicorn app.server:app --port 8001
```

### 5. Frontend (`apps/web`)
```bash
cd apps/web
pnpm install
pnpm dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Testing & Verification

| Component | Command | Coverage |
| :--- | :--- | :--- |
| **Frontend** | `cd apps/web && pnpm typecheck && pnpm lint && pnpm test` | TypeScript, ESLint, 8 Vitest suites (14 tests) |
| **Backend API** | `cd services/api && uv run pytest -v` | Unit, integration, red-team, AI security, E2E |
| **MCP Server** | `cd services/mcp-server && uv run pytest -v` | MCP server & tool contracts |
| **Security Audits** | `pnpm audit --audit-level=high` & `uv run bandit -r app -ll` | Dependency & SAST security gates |

---

## Production Docker Compose

```bash
docker compose -f docker-compose.prod.yml config --quiet
docker compose -f docker-compose.prod.yml run --rm migrate
docker compose -f docker-compose.prod.yml up -d
```
