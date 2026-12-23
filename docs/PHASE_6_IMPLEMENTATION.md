# DineFlow AI — Phase 6 Implementation Summary

## 1. MCP Architecture & Dependencies
- **Official Python MCP SDK**: `mcp==1.30.0` (`FastMCP`, `stateless_http=True`, `TransportSecuritySettings`).
- **LangGraph Adapter**: `langchain-mcp-adapters==0.3.2` (`MultiServerMCPClient`, `transport="streamable_http"`).
- **Service Boundary**: `services/mcp-server` (`dineflow-mcp-server`) is an independent ASGI service exposing `/mcp` (Streamable HTTP) and `/health/{live,ready}`. It delegates all business logic and SQL to protected internal FastAPI endpoints (`/api/v1/internal/mcp/*`), avoiding duplicate SQLAlchemy models.

## 2. Authentication, Scoped Context & Transport Security
- **Scoped Context Tokens (`services/api/app/auth/scoped_token.py` & `services/mcp-server/app/auth/token_validator.py`)**: Short-lived HMAC-SHA256 JWTs (`iss=dineflow-api`, `aud=dineflow-mcp`, `kid` key-version rotation support) carrying `sub` (`user_id`), `restaurant_id`, `role`, `scopes`, `conversation_id`, `execution_id`, `request_id`, `jti`, and `exp`.
- **Live Revalidation**: FastAPI `/api/v1/internal/mcp/*` revalidates `User.is_active` and `RestaurantMembership` in PostgreSQL on every request.
- **Concurrent Isolation**: `services/mcp-server/app/auth/context.py` uses Python `contextvars.ContextVar` (`_mcp_auth_ctx`)—zero shared global mutable state.
- **Origin & Size Security**: `OriginAndSizeMiddleware` validates `Origin` against `MCP_ALLOWED_ORIGINS` (`403`) and enforces `MCP_MAX_BODY_BYTES` (`413`), paired with `FastMCP` `TransportSecuritySettings`.

## 3. Complete 15-Tool MCP Catalogue
- **Read-Only (12)**: `get_restaurant`, `list_restaurants`, `get_existing_menu`, `search_menu_items`, `get_menu_categories`, `check_duplicate_items`, `get_menu_item_details`, `get_menu_summary`, `get_restaurant_analytics`, `get_category_summary`, `get_menu_statistics`, `get_recent_menu_activity`.
- **Write (3 — Approval Grant Required)**: `update_restaurant_details`, `create_menu_draft`, `update_menu_item`. All write tools require a server-signed `X-DineFlow-Approval-Grant` (`aud=dineflow-approval`, `status=APPROVED`) and are hidden from the default read-only `DineFlowMCPClient` discovery filter (`allow_write_tools=False`).

## 4. LangGraph MCP Client & PostgreSQL Checkpointer
- `DineFlowMCPClient` (`services/api/app/agent/mcp_client.py`) connects per execution with the user's scoped token, discovers tools via `MultiServerMCPClient.get_tools()`, invokes them over Streamable HTTP, and raises `MCPServiceUnavailableError` (`503`) if the MCP server is unreachable.
- `open_checkpointer` (`services/api/app/agent/checkpointer.py`) uses `AsyncPostgresSaver` (`langgraph-checkpoint-postgres==3.3.0`, `psycopg-binary==3.3.11`) when `APP_ENV=production` with PostgreSQL `DATABASE_URL`, and `MemorySaver` in offline/test mode.

## 5. Docker & Environment
- Added `mcp-server` service to `docker-compose.yml` (`expose: 8001`, `/health/ready` healthcheck, `api` depends on `mcp-server`).
- Added `MCP_SERVER_URL`, `MCP_REQUEST_TIMEOUT_SECONDS`, `MCP_ALLOWED_ORIGINS`, `MCP_AUTH_SIGNING_KEY`, `MCP_AUTH_KEY_VERSION`, `MCP_SERVICE_API_URL`, and `MCP_MAX_CONCURRENT_REQUESTS` to `.env.example`.

## 6. Actual Verification Results
- **`services/mcp-server` (`uv run pytest -v`)**: **3 passed in 0.45s** (real `streamablehttp_client` + `ClientSession`, all 15 tools discovered, 12 read tools + write rejection tested, Origin/Token/Concurrent isolation verified).
- **`services/api` (`uv run pytest -v`)**: **26 passed in 2.66s** (including end-to-end LangGraph -> `DineFlowMCPClient` -> `FastMCP` -> FastAPI -> DB, live membership revocation, write grant enforcement, and `MCPServiceUnavailableError`).
- **Pending Live Checks**: Live Groq `qwen/qwen3.8-27b` inference (`GROQ_API_KEY` unset) and live Docker/PostgreSQL `AsyncPostgresSaver` persistence (Docker daemon stopped).
