# DineFlow AI — 10-Phase Implementation Roadmap

This roadmap defines the exact 10-phase execution plan for **DineFlow AI**. Each phase builds strictly on its prerequisites with clear deliverables, acceptance criteria, and test requirements.

---

## Phase 1 — Product Planning and Architecture *(Current Phase)*
- **Objective**: Establish complete product requirements, monorepo architecture, PostgreSQL schema, LangGraph & MCP design, and 10-phase roadmap.
- **Prerequisites**: Repository inspection.
- **Deliverables**: `docs/PRODUCT_REQUIREMENTS.md`, `docs/SYSTEM_ARCHITECTURE.md`, `docs/DATABASE_DESIGN.md`, `docs/AGENT_AND_MCP_DESIGN.md`, `docs/IMPLEMENTATION_ROADMAP.md`.
- **Acceptance Criteria**: All five documents are internally consistent, cover the fixed stack (`Next.js`, `FastAPI`, `SQLAlchemy 2.x`, `PostgreSQL`, `Redis`, `LangGraph`, `Groq qwen/qwen3.8-27b`, `Official MCP SDK`), and contain zero placeholder sections.
- **Required Tests**: Cross-document consistency verification.

---

## Phase 2 — Project Foundation
- **Objective**: Bootstrap the monorepo, Docker Compose stack, database migrations, Redis, and authentication foundation.
- **Prerequisites**: Phase 1.
- **Expected Areas**: `apps/web`, `services/api`, `infra/docker`, `services/api/alembic`.
- **Deliverables**:
  - `docker-compose.yml` (PostgreSQL 16, Redis 7, FastAPI, Next.js).
  - `apps/web` (Next.js App Router, strict TypeScript, Tailwind CSS, Shadcn UI).
  - `services/api` (FastAPI, Pydantic Settings, SQLAlchemy 2.x, Alembic initial migration for `users`, `restaurants`, `restaurant_memberships`, `audit_logs`).
  - Auth endpoints (`/auth/register`, `/auth/login`, `/auth/logout`, `/auth/me`) with Argon2id/bcrypt + Redis `HttpOnly` sessions.
  - Landing (`/`), Register (`/register`), Login (`/login`), and protected App Shell.
- **Acceptance Criteria**: `docker compose up` starts services cleanly; Alembic migrations run; registration/login/logout and `GET /api/v1/health` pass.
- **Required Tests**: Pytest auth & session tests; Vitest frontend smoke tests.

---

## Phase 3 — Restaurant and Menu Management
- **Objective**: Deliver full multi-tenant restaurant and manual menu CRUD independent of AI.
- **Prerequisites**: Phase 2.
- **Expected Areas**: `services/api/app/{models,repositories,services,api}`, `apps/web/app/(dashboard)`.
- **Deliverables**:
  - Alembic migration for `menus`, `menu_categories`, `menu_items`, `menu_variants`.
  - `StorageProvider` abstraction + `LocalStorageProvider` for restaurant logo uploads.
  - RBAC (`OWNER`, `MANAGER`, `STAFF`) & tenant-isolation guards on all endpoints.
  - Screens: Restaurant Onboarding (`/onboarding`), Restaurant Profile & Management (`/restaurants`), Menu Management (`/menus`), Menu Editor (`/menus/[menuId]`) with search, category filter, reordering, variants, and availability toggle, plus Settings (`/settings`).
- **Acceptance Criteria**: All manual CRUD works without Groq; `STAFF` cannot delete menus or edit prices; cross-restaurant requests fail with `403`/`404`.
- **Required Tests**: Pytest CRUD, RBAC matrix, and cross-tenant isolation tests; Vitest form validation tests.

---

## Phase 4 — Groq Vision AI
- **Objective**: Implement multimodal menu extraction using Groq `qwen/qwen3.8-27b` and the human review UI.
- **Prerequisites**: Phase 3.
- **Expected Areas**: `services/agent/providers`, `services/api`, `apps/web/app/(dashboard)/digitize`.
- **Deliverables**:
  - Centralized `GroqProvider` reading `GROQ_API_KEY` and `GROQ_VISION_MODEL=qwen/qwen3.8-27b`.
  - Alembic migration for `menu_extraction_jobs`, `menu_images`, `menu_extraction_results`.
  - Magic-byte validation, image resizing, multi-page safe batching, PDF rasterization preprocessor, ARQ background worker, and bounded retry logic.
  - Strict Pydantic `MenuExtractionDraft` schema enforcing `null` for missing fields.
  - Screens: AI Menu Upload (`/digitize`) and AI Extraction Review (`/digitize/[jobId]`) with editable draft approval.
- **Acceptance Criteria**: Valid images extract structured drafts; missing prices are `null` and flagged; corrupt/oversized/rate-limited/malformed responses are handled gracefully.
- **Required Tests**: Pytest Vision pipeline tests (mocked Groq responses for happy path, null prices, 429 retries, invalid JSON, corrupt files).

---

## Phase 5 — LangGraph Agent
- **Objective**: Build the stateful LangGraph Restaurant Operations Assistant with PostgreSQL checkpointing.
- **Prerequisites**: Phase 4.
- **Expected Areas**: `services/agent/{graphs,nodes,state,providers}`, `apps/web/app/(dashboard)/assistant`.
- **Deliverables**:
  - Strongly typed `AgentState` and modular LangGraph `StateGraph` (`request_classifier`, `authentication_context_loader`, `restaurant_context_loader`, `response_generator`, etc.).
  - `langgraph-checkpoint-postgres` integration + Alembic migration for `agent_conversations`, `agent_executions`.
  - AI Assistant UI (`/assistant`) and Agent Activity History (`/assistant/history`) showing real workflow step events.
- **Acceptance Criteria**: Multi-turn conversations persist across requests via `thread_id`; hidden chain-of-thought is never exposed.
- **Required Tests**: Pytest graph routing, state persistence, and checkpoint recovery tests.

---

## Phase 6 — Custom MCP Server
- **Objective**: Implement the dedicated Python MCP Server (Streamable HTTP) and connect it to the LangGraph agent.
- **Prerequisites**: Phase 5.
- **Expected Areas**: `services/mcp-server`, `services/agent`.
- **Deliverables**:
  - Official Python MCP SDK server exposing the 15-tool catalogue (`Restaurant`, `Menu`, `Analytics` tools) over Streamable HTTP.
  - Scoped Context Token middleware propagating verified `user_id`, `restaurant_id`, and `role` from FastAPI -> LangGraph -> MCP Server.
  - MCP Client integration in `services/agent` (`langchain-mcp-adapters` / official SDK).
- **Acceptance Criteria**: Agent discovers and invokes MCP tools over Streamable HTTP; MCP tools delegate to shared domain services; model-supplied `restaurant_id` cannot override verified auth context.
- **Required Tests**: Pytest MCP tool discovery, input/output Pydantic validation, auth/RBAC, and tenant-isolation tests.

---

## Phase 7 — Agentic Workflows and Human Approval
- **Objective**: Connect end-to-end multi-step agentic workflows with mandatory human-in-the-loop approval interrupts.
- **Prerequisites**: Phase 6.
- **Expected Areas**: `services/agent/nodes`, `services/api`, `apps/web/app/(dashboard)/approvals`.
- **Deliverables**:
  - Complete workflow nodes: `upload_verifier`, `menu_extraction`, `existing_menu_retrieval`, `duplicate_detection`, `category_organizer`, `draft_builder`, `data_validator`, `human_approval`, `approved_execution`.
  - Alembic migration for `approval_requests`.
  - Pending Approvals screen (`/approvals`) + inline Assistant approval cards.
  - Transactional execution + `AuditLog` persistence upon `OWNER`/`MANAGER` approval.
- **Acceptance Criteria**: Agent pauses at `human_approval`, survives server restart via PostgreSQL checkpoint, and executes writes only after explicit human approval.
- **Required Tests**: Pytest end-to-end interrupt/resume, rejection, duplicate detection, and audit-log tests.

---

## Phase 8 — Analytics and Performance Engineering
- **Objective**: Build the database-backed Analytics Dashboard and benchmark performance at 10,000+ records.
- **Prerequisites**: Phase 7.
- **Expected Areas**: `services/api`, `apps/web/app/(dashboard)/{dashboard,analytics}`.
- **Deliverables**:
  - Server-side PostgreSQL `COUNT`/`GROUP BY` analytics APIs + Redis caching with mutation-based invalidation.
  - Main Dashboard (`/dashboard`) and Analytics (`/analytics`) screens using Recharts.
  - Seed script generating >= 10,000 menu & operational records + automated latency/payload benchmark suite.
- **Acceptance Criteria**: Zero hardcoded metrics; paginated queries; benchmark results recorded with actual measured p50/p95 timings.
- **Required Tests**: Pytest analytics accuracy tests against seeded data + benchmark verification.

---

## Phase 9 — Security, Testing and AI Evaluation
- **Objective**: Execute comprehensive security hardening, AI/Agent evaluation, and full-stack E2E testing.
- **Prerequisites**: Phase 8.
- **Expected Areas**: `tests/`, `services/api/tests`, `apps/web`.
- **Deliverables**:
  - Authorization & tenant-isolation audit across all REST and MCP endpoints; prompt-injection test cases.
  - Vision AI evaluation suite on manually verified menu image dataset (precision/recall/exact-match).
  - Agent evaluation suite (classification, tool selection, approval enforcement).
  - Playwright E2E suite covering auth, onboarding, menu CRUD, mocked Vision upload/review, Assistant, and Approvals.
- **Acceptance Criteria**: All Pytest, Vitest, Playwright, and AI evaluation suites pass with zero cross-tenant leaks.
- **Required Tests**: Full Pytest + Vitest + Playwright + AI evaluation runs.

---

## Phase 10 — Deployment and Production Verification
- **Objective**: Finalize production Docker images, environment templates, observability, and documentation.
- **Prerequisites**: Phase 9.
- **Expected Areas**: `infra/docker`, `README.md`, `services/*`, `apps/web`.
- **Deliverables**:
  - Production multi-stage Dockerfiles and `docker-compose.prod.yml` (Next.js, FastAPI, ARQ worker, MCP Server, PostgreSQL, Redis, S3-compatible storage config).
  - Structured JSON logging, health/readiness probes, and `.env.example` files for all services.
  - Final `README.md` and deployment verification checklist.
- **Acceptance Criteria**: Clean production build and smoke verification across all containers.
- **Required Tests**: Production container startup and health/E2E smoke suite.

---

## Key Technical Risks

1. **Groq `qwen/qwen3.8-27b` Preview Status & Rate Limits**: Preview models may change image limits or experience throttling. Mitigated by centralizing `GroqProvider`, enforcing bounded retries, and keeping manual CRUD independent of AI.
2. **MCP SDK / `langchain-mcp-adapters` Compatibility**: Streamable HTTP transport APIs are evolving; verify exact pinned versions in Phase 6 before integrating.
3. **PDF Rasterization Overhead**: Large multi-page PDFs can exhaust memory; mitigated by strict page-count and DPI caps in the dedicated PDF preprocessor.
4. **Prompt Injection via Menu Text**: Mitigated by untrusted-data delimiters, Pydantic output validation, and mandatory human approval before writes.
