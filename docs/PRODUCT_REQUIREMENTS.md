# DineFlow AI — Product Requirements Document (PRD)

## 1. Product Vision

**DineFlow AI** (*"The Intelligent Operating System for Restaurants"*) is a production-oriented, Agentic AI restaurant operations SaaS platform. It combines rigorous full-stack software engineering with multimodal vision AI, stateful LangGraph agent workflows, and a Model Context Protocol (MCP) server to help restaurant operators digitize menus, manage multi-restaurant catalogs, and monitor operations through a database-backed analytics dashboard.

AI in DineFlow AI acts as an intelligent, human-supervised assistant—never an unguarded autopilot—and all traditional restaurant and menu CRUD workflows operate independently of AI availability.

---

## 2. Problem Statement

Restaurant owners routinely manage menus across printed sheets, photographs, PDFs, and spreadsheets. Transitioning these menus into structured operational software creates several bottlenecks:

1. **Manual Entry Overhead**: Typing hundreds of dish names, descriptions, categories, prices, and variants is slow and error-prone.
2. **Unstructured OCR Limitations**: Generic OCR outputs raw text rather than normalized relational hierarchies (`Menu -> MenuCategory -> MenuItem -> MenuVariant`).
3. **Catalog Drift & Duplicates**: Merging newly photographed seasonal or regional menus with existing catalogs often introduces duplicate items, inconsistent categories, or missing prices.
4. **Trust & Safety**: Unsupervised AI tools risk fabricating prices, ingredients, or dietary claims—unacceptable for commercial hospitality operations.

DineFlow AI solves this by pairing **Groq Multimodal Vision (`qwen/qwen3.8-27b`)** with a **LangGraph Agent + MCP Tool Server** that extracts, cross-checks against existing menus, flags duplicates and missing fields, and requires **explicit human approval** before persisting changes to PostgreSQL.

---

## 3. Target Users & Role-Based Access Control

| Role | Code | Description |
| :--- | :--- | :--- |
| **Restaurant Owner** | `OWNER` | Proprietor or operations lead with full authority over assigned restaurants, staff, menus, AI approvals, and analytics. |
| **Restaurant Manager** | `MANAGER` | Shift or general manager who manages menus, runs AI digitization, reviews AI drafts, and views restaurant analytics. |
| **Restaurant Staff** | `STAFF` | Front-of-house or kitchen staff with read access to permitted menus and explicitly authorized operational actions (e.g., toggling item availability). |

### Permission Matrix

| Capability | `OWNER` | `MANAGER` | `STAFF` |
| :--- | :---: | :---: | :---: |
| Create a restaurant | Yes | Yes (becomes `OWNER` of new restaurant) | No |
| Edit restaurant profile, logo & settings | Yes | No | No |
| Manage restaurant memberships & invite staff | Yes | No | No |
| Create / edit / delete menus, categories, items, variants | Yes | Yes | No |
| Toggle item availability (`is_available`) | Yes | Yes | Yes |
| Upload menu photos & trigger AI extraction | Yes | Yes | No |
| Use AI Assistant (read/analysis queries) | Yes | Yes | Read-only menu queries |
| Review & approve/reject AI-proposed menu drafts | Yes | Yes | No |
| View restaurant analytics dashboard | Yes | Yes | Limited summary |
| View audit logs | Yes | No | No |

*Note: Authorization is enforced on every FastAPI endpoint and MCP tool call—never solely in the Next.js frontend.*

---

## 4. User Stories

1. **As a Restaurant Owner**, I want to upload photos of my printed menu and have the AI extract items, categories, prices, and variants into an editable draft so I can onboard a 100-item menu in minutes instead of hours.
2. **As a Restaurant Owner**, I want the AI assistant to compare my newly uploaded menu against my existing menu, flag duplicate dishes, and highlight missing prices so I don't pollute my live catalog.
3. **As a Restaurant Manager**, I want to manually create, edit, search, and filter menus and toggle item availability even if the Groq AI service is temporarily unavailable.
4. **As a Restaurant Owner**, I want to approve or reject every AI-proposed batch of changes before it touches my live database, with a full audit trail of who approved what.
5. **As a Multi-Restaurant Operator**, I want strict isolation between my restaurants so staff at Location A can never view or modify Location B's menus or analytics.
6. **As a Restaurant Manager**, I want a live database-backed analytics dashboard showing item counts, availability ratios, category distribution, and pending AI approvals.

---

## 5. Functional Requirements

### Module A: Authentication & User Management
- **FR-A1**: User registration, login, and logout with Argon2id/bcrypt password hashing and `HttpOnly`, `Secure`, `SameSite=Lax` session cookies (plus Redis-backed session store with expiration).
- **FR-A2**: Protected frontend routes and FastAPI dependencies validating session & restaurant membership on every request.
- **FR-A3**: User profile management and standardized authentication error responses (`401`, `403`) without leaking account existence.

### Module B: Restaurant Management
- **FR-B1**: Create and edit restaurants (name, address, phone, email, cuisine type, currency, timezone, operational settings) and upload restaurant logo.
- **FR-B2**: Multi-restaurant support per user with an active restaurant context switcher.
- **FR-B3**: Membership management: invite/add staff by email and assign `OWNER`, `MANAGER`, or `STAFF` roles.
- **FR-B4**: Strict multi-tenant data isolation scoped by `restaurant_id`.

### Module C: Menu Management (Independent of AI)
- **FR-C1**: Full CRUD for Menus, Menu Categories (with `sort_order` reordering), Menu Items (name, description, price in integer minor units, currency, dietary label, availability), and Menu Variants.
- **FR-C2**: Dietary labels (`vegetarian`, `non_vegetarian`, `vegan`, `gluten_free`, `unknown`) may only be assigned from explicit source evidence or manual user confirmation.
- **FR-C3**: Server-side search (`q`), category filtering, availability filtering, and recently updated items list.

### Module D: Multimodal Vision AI — Groq (`qwen/qwen3.8-27b`)
- **FR-D1**: Accept JPEG, JPG, PNG, and WebP menu photographs (single or multi-page).
- **FR-D2**: Separate PDF processing strategy: PDFs must be explicitly rasterized to bounded-resolution page images in a dedicated preprocessing step (not sent raw as image requests); in MVP, image uploads are primary and PDF rasterization is handled by a dedicated server-side converter or deferred cleanly if disabled.
- **FR-D3**: Validate file magic bytes, dimensions, and size; resize oversized images safely before calling Groq Vision (`qwen/qwen3.8-27b`).
- **FR-D4**: Validate model output with strict Pydantic schemas. Missing/illegible fields must be `null` and flagged (`needs_review: true`). Never invent prices, ingredients, descriptions, or dietary tags.
- **FR-D5**: Handle unsupported formats, corrupt images, unreadable photos, Groq auth errors, timeouts, rate limits, and invalid JSON with bounded exponential backoff retries (no infinite retries on 4xx/auth errors).

### Module E: Agentic AI Assistant (LangGraph + MCP)
- **FR-E1**: Natural-language Restaurant Operations Assistant backed by a stateful **LangGraph** workflow and **MCP Server** (Streamable HTTP).
- **FR-E2**: Support multi-step workflows: classify request -> load auth & restaurant context -> verify upload -> run extraction -> fetch existing menu -> detect duplicates -> organize categories -> build draft -> validate -> **interrupt for human approval** -> execute approved DB writes -> return concise summary.
- **FR-E3**: Persistent LangGraph checkpointing in PostgreSQL so interrupted approval workflows survive restarts and resume safely.
- **FR-E4**: Assistant UI displaying messages, real-time workflow status/tool activity summaries (never raw chain-of-thought), extraction results, proposed diffs, validation warnings, and approval controls.

### Module F: Operational Analytics Dashboard
- **FR-F1**: Database-backed KPIs: total restaurants, total menus, total categories, total items, available vs. unavailable items, pending AI approvals, AI extraction job counts.
- **FR-F2**: Visualizations (Recharts): category-wise item distribution, restaurant-wise summaries, recent menu changes.
- **FR-F3**: All aggregations computed server-side in PostgreSQL with Redis caching and mutation-based invalidation.

### Module G: UI/UX Screens (16 Planned Screens)
1. Landing page (`/`)
2. Registration (`/register`)
3. Login (`/login`)
4. Restaurant onboarding (`/onboarding`)
5. Main dashboard (`/dashboard`)
6. Restaurant profile (`/restaurants/[id]`)
7. Restaurant management (`/restaurants`)
8. Menu management (`/menus`)
9. Menu editor (`/menus/[menuId]`)
10. AI menu upload (`/digitize`)
11. AI extraction review (`/digitize/[jobId]`)
12. AI assistant (`/assistant`)
13. Agent activity history (`/assistant/history`)
14. Pending approvals (`/approvals`)
15. Analytics (`/analytics`)
16. Settings (`/settings`)

---

## 6. Non-Functional Requirements

| Category | Requirement |
| :--- | :--- |
| **Performance** | Handle >= 10,000 menu and operational records efficiently via PostgreSQL indexing, server-side `COUNT`/`GROUP BY` aggregations, pagination, Redis caching, and N+1 prevention. Benchmarks will be measured in Phase 8 (no unmeasured claims). |
| **Security** | Server-side RBAC & tenant isolation, Argon2id/bcrypt hashing, HttpOnly cookies, CSRF protection, magic-byte upload checks, prompt injection defense (menu text treated strictly as untrusted data), and zero secret exposure. |
| **Reliability** | Transactional DB writes, persistent LangGraph checkpoints, graceful degradation when Groq is unavailable, bounded retries with timeouts. |
| **Maintainability** | Strict TypeScript + Python type hints, Pydantic v2, SQLAlchemy 2.x + Alembic, shared backend services used by both REST routes and MCP tools. |
| **Usability** | Clean, minimal, accessible Shadcn UI with consistent loading skeletons, empty states, error states, and responsive sidebar/mobile drawer navigation. |

---

## 7. MVP Scope vs. Out-of-Scope

### In Scope (MVP — Phases 1–10)
- Email/password auth, Redis-backed HttpOnly sessions, and `OWNER`/`MANAGER`/`STAFF` RBAC.
- Multi-restaurant CRUD, logos, memberships, and strict tenant isolation.
- Full Menu, Category, Item, and Variant CRUD independent of AI.
- Groq Vision (`qwen/qwen3.8-27b`) menu digitization with Pydantic validation and review UI.
- LangGraph Restaurant Operations Assistant + Official Python MCP Server (Streamable HTTP) with human-in-the-loop approval interrupts and PostgreSQL checkpointing.
- Database-backed Analytics Dashboard + 16 SaaS UI screens.
- Pytest, Vitest, Playwright, Vision/Agent evaluation suites, and Docker Compose deployment.

### Out of Scope (Post-MVP)
- POS hardware/software integrations (Square, Toast, Clover).
- Online ordering, shopping cart, and payment processing (Stripe).
- Kitchen Display System (KDS) and real-time order routing.
- Public customer QR menu storefront.
- OAuth/SSO providers (Google/GitHub) — can be added onto the session layer later.
- Multi-language automatic menu translation.

---

## 8. Key Assumptions & Operational Decisions

1. **Fixed Groq Model (`qwen/qwen3.8-27b`)**: Centralized via `GROQ_CHAT_MODEL` and `GROQ_VISION_MODEL`. Because `qwen/qwen3.8-27b` may carry Preview status on Groq, its availability, rate limits, and image-input limits are treated as an operational risk and abstracted behind `services/agent/providers/groq_provider.py` (never silently swapped on error).
2. **Integer Minor-Unit Pricing**: All prices are stored in PostgreSQL as integer minor units (`price_cents`, e.g., `22000` for `220.00 INR` or `1299` for `$12.99`) alongside an ISO 4217 currency code.
3. **PDF Strategy**: PDFs are not passed directly to Groq Vision as raw binary; a dedicated PDF-to-image rasterizer (`pypdfium2` / `pdf2image` with strict page-count & DPI caps) converts pages to PNG/JPEG before entering the standard image pipeline.
