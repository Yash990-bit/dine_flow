# DineFlow AI — Formal Security Threat Model (STRIDE + OWASP)

## 1. Scope & Assets to Protect
DineFlow AI is a multi-tenant restaurant operations SaaS platform with an independent MCP server, LangGraph agent orchestration, Groq Vision (`qwen/qwen3.8-27b`) menu extraction, PostgreSQL persistence, Redis caching/sessions, and private file storage.

| Asset ID | Asset | Classification | Storage / Boundary |
|---|---|---|---|
| A1 | User accounts & Argon2id password hashes | Confidential | PostgreSQL (`users`) |
| A2 | Session tokens & `HttpOnly` cookies | Secret | Redis (`session:*`) + Browser Cookie |
| A3 | Restaurant, Menu, Category, Item, Variant records | Tenant-Confidential | PostgreSQL (`restaurants`, `menus`, ...) |
| A4 | Uploaded menu images & PDFs | Tenant-Confidential | Private local/object storage (`storage/uploads`) |
| A5 | `GROQ_API_KEY` | Secret | Server env only (`services/api`) |
| A6 | `MCP_AUTH_SIGNING_KEY` (HMAC-SHA256) | Secret | Shared between `services/api` & `services/mcp-server` |
| A7 | Scoped context tokens & one-time `ApprovalGrantToken`s | Secret / Short-lived | In-memory / HTTP `Authorization` & `X-Approval-Grant` headers |
| A8 | LangGraph checkpoints & conversation history | Tenant-Confidential | PostgreSQL (`agent_conversations`, `checkpoints`) |
| A9 | Approval requests & audit logs | Integrity-Critical | PostgreSQL (`approval_requests`, `audit_logs`) |
| A10 | Redis analytics cache | Tenant-Confidential | Redis (`dineflow:analytics:v1:restaurant:{id}:*`) |

## 2. Threat Actors
1. **Unauthenticated external attacker** (internet/network).
2. **Malicious registered user** (authenticated tenant A probing tenant B).
3. **Restaurant STAFF member** attempting privilege escalation to MANAGER/OWNER.
4. **Compromised restaurant account** attempting bulk abuse or brute-force.
5. **Malicious uploaded menu document** (decompression bombs, polyglots, path traversal, PDF explosion).
6. **Prompt injection payload** inside user chat or uploaded menu images/PDFs.
7. **Manipulated LLM tool call** attempting unauthorized writes or approval bypass.
8. **Leaked/replayed scoped context token or approval grant**.

## 3. Trust Boundaries
- **TB1**: Browser <-> Next.js (`apps/web`)
- **TB2**: Next.js / Browser <-> FastAPI (`services/api`, cookie + CORS + rate limit)
- **TB3**: FastAPI <-> PostgreSQL & Redis (parameterized SQLAlchemy, tenant-scoped keys)
- **TB4**: FastAPI <-> Groq API (`GROQ_API_KEY` server-only, untrusted model output validated via Pydantic)
- **TB5**: FastAPI LangGraph Agent <-> MCP Client <-> `dineflow-mcp-server` (Streamable HTTP, Origin validation, HMAC scoped JWT)
- **TB6**: `dineflow-mcp-server` <-> Internal FastAPI `/api/v1/internal/mcp/*` (HMAC scoped token + one-time `ApprovalGrantToken` + DB membership revalidation)
- **TB7**: FastAPI / ARQ Worker <-> Private File Storage (UUID keys, path traversal containment)

## 4. STRIDE Risk Assessment

| ID | Category | Threat & Attack Scenario | Affected Component | Likelihood | Impact | Risk | Existing / Required Mitigation | Verification |
|---|---|---|---|---|---|---|---|---|
| T1 | Spoofing | Brute-force login or session fixation against `/auth/login` | Auth API | Medium | High | **High** | Argon2id + `HttpOnly` cookie; **Added**: Redis/in-memory rate limit (`429`), session rotation on login | `test_red_team.py`, `test_auth.py` |
| T2 | Tampering / Elevation | IDOR across restaurants, menus, extractions, approvals, checkpoints, analytics | API & Repositories | Medium | Critical | **Critical** | `require_restaurant_role` + `restaurant_id` scoped queries | `test_red_team.py`, `test_analytics_and_cache.py` |
| T3 | Elevation | STAFF/Agent attempts `update_menu_item`, `create_menu_draft`, or `update_restaurant_details` without approval | LangGraph + MCP | Medium | Critical | **Critical** | `allow_write_tools=False` default, LangGraph `interrupt()`, `ApprovalRequest` + one-time `ApprovalGrantToken` bound to tool/entity/payload hash | `test_approvals_hitl.py`, `test_red_team.py` |
| T4 | Tampering | Replay or payload tampering of `ApprovalGrantToken` or `ScopedContextClaims` | MCP Server + Internal API | Low | Critical | **High** | HMAC-SHA256 `iss`/`aud`/`exp`/`jti`, DB `jti` consumption check, payload hash re-verification | `test_mcp_integration.py`, `test_red_team.py` |
| T5 | Denial of Service | Decompression bomb, PDF page explosion, oversized request body, or API flooding | Upload & API | Medium | High | **High** | `MAX_IMAGE_PIXELS=25MP`, magic-byte check, `MENU_MAX_PDF_PAGES=15`; **Added**: `RequestSizeLimitMiddleware` & `RateLimitMiddleware` | `test_media_and_storage.py`, `test_red_team.py` |
| T6 | Information Disclosure | Prompt injection in chat or menu image/PDF attempts to leak `GROQ_API_KEY` or cross-tenant data | AI / LangGraph | High | High | **High** | Server-only `GROQ_API_KEY`, log redaction, Pydantic structured output, system-enforced tenant context | `test_ai_security_eval.py`, `test_red_team.py` |
| T7 | Information Disclosure | Cross-tenant Redis cache poisoning or leakage | `AnalyticsCache` | Low | High | **Medium** | `dineflow:analytics:v1:restaurant:{id}:*` keys, tenant-scoped `scan_iter` invalidation | `test_analytics_and_cache.py`, `test_red_team.py` |
| T8 | Tampering / Info Disclosure | Stored XSS via malicious menu item names/descriptions rendered in Next.js | Frontend (`apps/web`) | Medium | Medium | **Medium** | React auto-escaping (no `dangerouslySetInnerHTML`), **Added**: restrictive CSP & security headers in `next.config.ts` | `test_red_team.py` + Vitest |
