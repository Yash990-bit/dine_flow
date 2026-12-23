# DineFlow AI — System Architecture

## 1. Repository Inspection Summary

Inspection of `/Users/yashraghubanshi/Desktop/DineFlow` confirmed no existing `package.json`, `pyproject.toml`, `requirements.txt`, `.env`, or application source code (only prior draft docs in `docs/`). Available local runtimes: Node.js `v26.13.0`, npm `11.20.0`, pnpm `10.20.0`, Python `3.14.2`, Git `2.56.0`, Docker `29.10.1`. Because the codebase is greenfield, we establish a clean, modular monorepo.

---

## 2. High-Level System Architecture

DineFlow AI is a **modular monorepo** with four cleanly separated runtime components:
1. **Web Frontend (`apps/web`)**: Next.js App Router (TypeScript, Tailwind, Shadcn UI, Recharts).
2. **Core Backend API (`services/api`)**: FastAPI + Pydantic v2 + SQLAlchemy 2.x + Alembic (single source of truth for all PostgreSQL access and business services).
3. **Agentic AI Orchestrator (`services/agent`)**: LangGraph stateful workflow engine calling Groq (`qwen/qwen3.8-27b`) and discovering tools via the MCP Client.
4. **MCP Server (`services/mcp-server`)**: Official Python MCP SDK server exposing Restaurant, Menu, and Analytics tools over **Streamable HTTP**, delegating to the shared backend domain services.

```mermaid
flowchart TB
    Browser["Browser Client (Next.js / Shadcn UI / Recharts)"]
    NextApp["apps/web: Next.js App Router (SSR, RSC, BFF Proxy)"]
    FastAPI["services/api: FastAPI REST API + Auth + Shared Domain Services"]
    Agent["services/agent: LangGraph Orchestrator + Checkpointer"]
    MCPClient["MCP Client (langchain-mcp-adapters / Official SDK)"]
    MCPServer["services/mcp-server: Official Python MCP Server (Streamable HTTP)"]
    Groq["Groq API (qwen/qwen3.8-27b Chat & Vision)"]
    DB[("PostgreSQL 16 (App Data + Checkpoints + Audit)")]
    Redis[("Redis 7 (Sessions, Cache, Rate Limits, Job Queue)")]
    Storage["Object Storage (Local FS Dev / S3 Prod)"]

    Browser -->|HTTPS + HttpOnly Cookie| NextApp
    NextApp -->|REST JSON / Multipart| FastAPI
    FastAPI -->|Invoke / Resume Graph| Agent
    FastAPI --> DB
    FastAPI --> Redis
    FastAPI --> Storage
    Agent -->|Chat & Vision| Groq
    Agent -->|Checkpoint State| DB
    Agent --> MCPClient
    MCPClient -->|Streamable HTTP + Scoped Auth Context| MCPServer
    MCPServer -->|Calls Shared Domain Services| FastAPI
```

---

## 3. Complete Fixed Technology Stack

| Layer | Technology | Notes |
| :--- | :--- | :--- |
| **Frontend** | Next.js App Router, TypeScript (`strict: true`), Tailwind CSS, Shadcn UI, Recharts, React Hook Form, Zod | Communicates exclusively with FastAPI; zero direct DB access. |
| **Backend API** | Python 3.12+, FastAPI, Pydantic v2, SQLAlchemy 2.x, Alembic | Single ORM (`SQLAlchemy 2.x`). No Prisma. |
| **Database** | PostgreSQL 16 | Primary relational store, audit logs, LangGraph checkpoints. |
| **Cache / Sessions / Queue** | Redis 7 | Sessions, rate limiting, analytics cache, lightweight job queue (ARQ). |
| **Agentic AI** | LangGraph, LangChain (minimal), Groq API (`qwen/qwen3.8-27b`), Pydantic | Centralized model config; human-in-the-loop interrupts. |
| **MCP** | Official Python MCP SDK (`mcp`), Streamable HTTP, `langchain-mcp-adapters` | Standardized tool discovery and execution. |
| **Infrastructure & Testing** | Docker, Docker Compose, Pytest, Vitest, Playwright | Reproducible local & production environments. |

---

## 4. Monorepo Structure & Module Boundaries

```text
dineflow-ai/
├── apps/
│   └── web/                      # Next.js App Router frontend
│       ├── app/                  # Routes (16 screens) + BFF route handlers if needed
│       ├── components/           # Shadcn UI, layout, menu editor, AI assistant, charts
│       ├── hooks/                # React Query / fetch hooks
│       ├── lib/                  # API client, Zod schemas, formatters
│       └── types/                # TypeScript DTOs matching FastAPI schemas
├── services/
│   ├── api/                      # FastAPI application & shared domain services
│   │   ├── app/
│   │   │   ├── api/              # Versioned FastAPI routers (/api/v1/*)
│   │   │   ├── core/             # Config (Pydantic Settings), logging, exceptions, security
│   │   │   ├── models/           # SQLAlchemy 2.x ORM models
│   │   │   ├── schemas/          # Pydantic v2 request/response schemas
│   │   │   ├── repositories/     # Tenant-scoped SQLAlchemy queries
│   │   │   ├── services/         # Reusable business services (used by API & MCP)
│   │   │   ├── auth/             # Session validation, RBAC, scoped context tokens
│   │   │   └── main.py
│   │   ├── alembic/              # Database migrations
│   │   └── tests/                # Pytest unit & integration tests
│   ├── agent/                    # LangGraph agent & Groq vision/chat provider
│   │   ├── graphs/               # Compiled StateGraph definitions
│   │   ├── nodes/                # Modular graph nodes
│   │   ├── state/                # TypedDict / Pydantic AgentState
│   │   ├── providers/            # Centralized Groq provider (qwen/qwen3.8-27b)
│   │   └── services/             # Vision extraction & agent runner
│   └── mcp-server/               # Official Python MCP Server (Streamable HTTP)
│       ├── tools/                # 15 MCP tool definitions (Restaurant, Menu, Analytics)
│       ├── resources/            # Read-only MCP resources if needed
│       ├── auth/                 # Scoped identity verification middleware
│       └── server.py             # Streamable HTTP MCP entrypoint
├── packages/
│   └── shared-contracts/         # Shared OpenAPI / JSON schema definitions
├── infra/
│   └── docker/                   # Dockerfiles & docker-compose.yml
├── docs/                         # Architecture & planning documentation
└── tests/                        # Cross-service E2E (Playwright) & AI evals
```

### Dependency Rules
- `apps/web` -> communicates with `services/api` over HTTP only.
- `services/api` routers -> call `services/api/app/services` -> call `repositories` -> `models`.
- `services/mcp-server` tools -> verify scoped auth context -> call `services/api/app/services` (no duplicated SQL).
- `services/agent` -> calls `GroqProvider` and `MCPClient` (no direct SQLAlchemy queries to business tables).

---

## 5. Frontend Architecture (`apps/web`)

- **App Shell & Navigation**:
  - Public routes: `/` (Landing), `/login`, `/register`.
  - Protected App Shell: Collapsible left sidebar (`Dashboard`, `Menus`, `AI Digitize`, `AI Assistant`, `Approvals`, `Analytics`, `Restaurants`, `Settings`), top bar with **Active Restaurant Switcher**, pending-approvals badge, and user menu. Mobile responsive drawer.
- **16 Planned Screens**: Landing, Registration, Login, Restaurant Onboarding, Main Dashboard, Restaurant Profile, Restaurant Management, Menu Management, Menu Editor, AI Menu Upload, AI Extraction Review, AI Assistant, Agent Activity History, Pending Approvals, Analytics, Settings.
- **State & Resilience**: React Hook Form + Zod for forms; explicit loading skeletons, domain empty states with primary CTAs, inline validation warnings, and global/scoped error boundaries.
- **AI Assistant UI**: Streams/polls real workflow events (`"Retrieving existing restaurant menu"`, `"Checking duplicate food items"`, `"Preparing your draft"`), renders structured extraction previews, diffs, and Approval/Reject action cards. Never renders private chain-of-thought.

---

## 6. Backend & Background Job Architecture (`services/api`)

- **FastAPI + SQLAlchemy 2.x + Pydantic v2**: Strict type hints, dependency-injected `AsyncSession`, centralized `AppException` handlers returning `{ "error": { "code", "message", "details" } }`.
- **Lightweight Background Jobs**: Long-running Vision extractions and multi-page batches should not block HTTP request threads. Instead of introducing heavy Celery/RabbitMQ infrastructure, we use **ARQ (async Redis queue)** sharing the already-required **Redis** instance and Python codebase, with job state persisted in `menu_extraction_jobs` in PostgreSQL.

---

## 7. Groq Provider & Multimodal Vision Architecture

### Centralized Model Configuration
```env
GROQ_API_KEY=
GROQ_CHAT_MODEL=qwen/qwen3.8-27b
GROQ_VISION_MODEL=qwen/qwen3.8-27b
```
All Groq calls flow through `services/agent/providers/groq_provider.py`, reading from centralized Pydantic Settings. Model IDs are never hardcoded in nodes, routes, or tools.
- **Operational Risk**: `qwen/qwen3.8-27b` may be in Preview on Groq; the provider wrapper isolates request/response formatting so a deliberate future model change requires editing one adapter, while **never** silently switching models on error.

### Vision Extraction Pipeline
1. **Upload & Validation**: Accept JPEG, JPG, PNG, WebP. Verify magic bytes, file size (e.g., <= 10 MB/image), and dimensions. Reject corrupt or unsupported files immediately (`400`/`415`/`413`).
2. **PDF Processing Strategy**: PDFs are **not** sent as raw image requests. A dedicated preprocessor (`pypdfium2` / `pdf2image`) rasterizes up to N pages into bounded-resolution PNG/JPEG images before entering the image pipeline.
3. **Image Optimization & Batching**: Resize overly large images while preserving text legibility; batch multi-page menus safely within Groq's documented image-count and token limits (verified at implementation time).
4. **Structured Extraction & Anti-Hallucination**: Prompt instructs `qwen/qwen3.8-27b` to extract only visible menu content, output `null` for missing/illegible fields, and flag `needs_review: true`.
5. **Pydantic Validation & Retries**: Parse JSON strictly with Pydantic. Transient 429/5xx/timeout errors use bounded exponential backoff (max 2–3 retries); permanent 401/400/validation failures fail fast and record `error_code` on `MenuExtractionJob`.

---

## 8. Redis Architecture

Redis 7 serves four focused roles:
1. **Session Store**: Fast lookup & revocation of `HttpOnly` session IDs (`session:{token_hash}`).
2. **Rate Limiting**: Sliding-window counters per IP and per user on `/auth/*`, `/digitize/*`, and `/agent/*`.
3. **Analytics Cache**: Cached JSON summaries keyed by `analytics:restaurant:{restaurant_id}:v1` (TTL 300s), explicitly invalidated on menu, category, item, or approval mutations.
4. **Lightweight Job Queue (ARQ)**: Dispatches async Vision extraction jobs without blocking FastAPI workers.

---

## 9. File Storage Architecture

- **Metadata in PostgreSQL (`menu_images`), Binaries in Object Storage**: Never store large image binaries in relational tables.
- **`StorageProvider` Abstraction**:
  - `LocalStorageProvider` (dev): Stores files in `./storage/uploads/` outside any public static folder.
  - `S3StorageProvider` (prod): Private S3-compatible bucket (AWS S3 / Cloudflare R2 / MinIO).
- **Controlled Access**: Files are stored under UUID keys and accessed only via authenticated FastAPI endpoints (verifying `RestaurantMembership`) or short-lived presigned URLs.
- **Retention**: Failed/abandoned extraction uploads older than 30 days are eligible for scheduled cleanup; approved menu images are retained with the restaurant record until deleted.

---

## 10. Security Architecture

- **Auth & Sessions**: Argon2id (or bcrypt) password hashing; `HttpOnly`, `Secure`, `SameSite=Lax` cookies; Redis session store with explicit TTL; CSRF double-submit or `Origin`/`Referer` + custom header validation on state-changing requests.
- **RBAC & Tenant Isolation**: Every FastAPI route and MCP tool validates user identity and `RestaurantMembership` role; all SQLAlchemy queries filter by `restaurant_id`.
- **Prompt Injection Defense**: Uploaded menu text, OCR strings, and descriptions are wrapped as untrusted data delimiters in prompts and never interpolated as system instructions.
- **Secrets**: `GROQ_API_KEY`, `DATABASE_URL`, `REDIS_URL`, `SESSION_SECRET`, and internal MCP signing keys live strictly on the server and are never logged or sent to the browser.

---

## 11. Performance Architecture

Designed for **>= 10,000 menu and operational records**:
- **Server-Side Aggregation**: Analytics endpoints execute PostgreSQL `COUNT()`, `GROUP BY`, and indexed `DATE_TRUNC()` queries—never transferring thousands of rows to Next.js or the browser.
- **Pagination & N+1 Prevention**: All list endpoints enforce bounded pagination (`limit <= 100`) and SQLAlchemy `selectinload`/`joinedload` where relations are needed.
- **Caching & Timeouts**: Redis caches dashboard summaries with mutation-driven invalidation; Groq API calls enforce strict request timeouts and bounded retries.
- **Benchmarking**: Real latency and payload benchmarks will be measured in Phase 8 against a 10,000+ record seeded dataset.
