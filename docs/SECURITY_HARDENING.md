# DineFlow AI — Security Hardening Controls

## 1. Authentication & Session Security
- **Password Hashing**: Argon2id via `argon2-cffi` (`services/api/app/core/security.py`); plaintext passwords are never persisted or returned.
- **Session Management**: 256-bit random tokens (`secrets.token_urlsafe(32)`), stored in Redis hashed via **HMAC-SHA256** (`hmac.new(secret, token, sha256)`).
- **Cookie Security**: `HttpOnly`, configurable `Secure` (`COOKIE_SECURE`), `SameSite=lax`.
- **Session Rotation**: `POST /api/v1/auth/login` revokes any existing session cookie before issuing a new token, preventing session fixation. `POST /api/v1/auth/logout` dynamically reads `settings.session_cookie_name`.

## 2. RBAC & Multi-Tenant Isolation
- Centralized `require_restaurant_role(...)` dependency (`OWNER`, `MANAGER`, `STAFF`) validates active membership in PostgreSQL on every restaurant-scoped endpoint.
- All repositories (`MenuRepository`, `RestaurantRepository`, `AnalyticsRepository`, `ExtractionRepository`, `ApprovalRepository`, `AgentRepository`) filter explicitly by `restaurant_id`.

## 3. API Security & Rate Limiting
- **HTTP Security Headers** (`SecurityHeadersMiddleware`): `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cache-Control: no-store` on auth/internal/approval routes, and `Strict-Transport-Security` in production.
- **Request Size Limit** (`RequestSizeLimitMiddleware`): Rejects payloads exceeding 25 MB with `413 Payload Too Large`.
- **Explicit CORS**: Restricted to configured `CORS_ORIGINS` with explicit `allow_methods` and `allow_headers` (no wildcard methods/headers).
- **Rate Limiting** (`RateLimitMiddleware`): Redis-backed sliding/fixed window with in-memory fallback for auth (`20/60s`), extractions (`15/60s`), assistant (`30/60s`), approval decisions (`20/60s`), and analytics (`120/60s`), returning `429 Too Many Requests` + `Retry-After`.

## 4. File Upload & PDF Processing Security
- Magic-byte + Pillow `img.verify()` validation (`JPEG`, `PNG`, `WEBP`), `Image.MAX_IMAGE_PIXELS = 25_000_000` decompression bomb guard, `MENU_MAX_PDF_PAGES=15` limit, UUID storage keys, and path traversal containment.

## 5. AI, MCP & Approval Security
- `GROQ_API_KEY` is server-only and redacted from structured JSON logs (`JsonFormatter` redacts `gsk_*`, `Bearer *`, `dineflow_session=*`).
- `DineFlowMCPClient` defaults to `allow_write_tools=False`; all writes require LangGraph `interrupt()` -> `ApprovalRequest` -> one-time `ApprovalGrantToken` bound to `user_id`, `restaurant_id`, `operation`, `target_entity_id`, and `canonical_payload_hash`.
- `services/mcp-server` enforces Origin validation, DNS rebinding protection, HMAC scoped JWT verification, and `ContextVar` request isolation.

## 6. Frontend Security (`apps/web`)
- `next.config.ts` enforces `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
- Zero `dangerouslySetInnerHTML`, zero `eval()`, and zero session tokens in `localStorage`.
