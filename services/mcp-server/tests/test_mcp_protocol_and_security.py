import asyncio
import json
import time
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
import httpx
import jwt
import pytest
from mcp import ClientSession
from mcp.client.streamable_http import streamablehttp_client
from app.config import MCPSettings
from app.server import create_mcp_server

SIGNING_KEY = "test-mcp-signing-key-32-bytes-long!"


def _make_token(
    *,
    user_id: str | None = None,
    restaurant_id: str | None = None,
    role: str = "OWNER",
    exp_offset: int = 300,
    aud: str = "dineflow-mcp",
    iss: str = "dineflow-api",
    kid: str = "v1",
    key: str = SIGNING_KEY,
) -> str:
    now = int(time.time())
    return jwt.encode(
        {
            "iss": iss,
            "aud": aud,
            "sub": user_id or str(uuid.uuid4()),
            "restaurant_id": restaurant_id or str(uuid.uuid4()),
            "role": role,
            "scopes": ["restaurant:read", "menu:read", "analytics:read"],
            "conversation_id": "conv-1",
            "execution_id": "exec-1",
            "request_id": "req-1",
            "iat": now,
            "exp": now + exp_offset,
            "jti": uuid.uuid4().hex,
            "kid": kid,
        },
        key,
        algorithm="HS256",
        headers={"kid": kid},
    )


class _FakeBackendTransport(httpx.AsyncBaseTransport):
    """Simulates FastAPI internal endpoints while echoing X-DineFlow-Scoped-Token restaurant_id."""

    async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
        token = request.headers.get("x-dineflow-scoped-token", "")
        claims = jwt.decode(token, SIGNING_KEY, algorithms=["HS256"], audience="dineflow-mcp", issuer="dineflow-api")
        rest_id = claims["restaurant_id"]
        path = request.url.path

        if path.endswith("/internal/mcp/restaurant") and request.method == "GET":
            return httpx.Response(200, json={"id": rest_id, "name": f"Rest-{rest_id[:6]}", "role": claims["role"]})
        if path.endswith("/internal/mcp/restaurant") and request.method == "PATCH":
            if not request.headers.get("x-dineflow-approval-grant"):
                return httpx.Response(403, json={"error": {"code": "FORBIDDEN", "message": "Approval grant required."}})
            return httpx.Response(200, json={"id": rest_id, "name": "Updated"})
        if path.endswith("/internal/mcp/restaurants"):
            return httpx.Response(200, json={"items": [{"id": rest_id, "name": "Demo"}], "meta": {"total": 1}})
        if path.endswith("/internal/mcp/menus"):
            return httpx.Response(200, json={"menus": [], "total": 0})
        if path.endswith("/internal/mcp/items/search"):
            return httpx.Response(200, json={"items": [], "total": 0, "page": 1, "page_size": 25})
        if path.endswith("/internal/mcp/categories"):
            return httpx.Response(200, json={"categories": []})
        if path.endswith("/internal/mcp/items/check-duplicates"):
            return httpx.Response(200, json={"duplicates": [], "checked_count": 1})
        if path.endswith("/internal/mcp/menus/draft"):
            if not request.headers.get("x-dineflow-approval-grant"):
                return httpx.Response(403, json={"error": {"code": "FORBIDDEN", "message": "Approval grant required."}})
            return httpx.Response(200, json={"menu_id": str(uuid.uuid4()), "status": "DRAFT"})
        if "/internal/mcp/items/" in path and request.method == "PATCH":
            if not request.headers.get("x-dineflow-approval-grant"):
                return httpx.Response(403, json={"error": {"code": "FORBIDDEN", "message": "Approval grant required."}})
            return httpx.Response(200, json={"id": "item-1"})
        if "/internal/mcp/items/" in path and request.method == "GET":
            return httpx.Response(200, json={"id": "item-1", "name": "Paneer Tikka", "price": "220.00"})
        if path.endswith("/internal/mcp/menus/summary"):
            return httpx.Response(200, json={"total_categories": 1, "total_items": 2, "available_items": 2, "unavailable_items": 0})
        if path.endswith("/internal/mcp/analytics/restaurant"):
            return httpx.Response(200, json={"total_menus": 1, "total_categories": 1, "total_items": 2, "available_items": 2, "unavailable_items": 0, "pending_extraction_jobs": 0, "recent_items": []})
        if path.endswith("/internal/mcp/analytics/categories"):
            return httpx.Response(200, json={"categories": []})
        if path.endswith("/internal/mcp/analytics/menu-stats"):
            return httpx.Response(200, json={"total_items": 2, "available_items": 2, "unavailable_items": 0})
        if path.endswith("/internal/mcp/analytics/activity"):
            return httpx.Response(200, json={"events": []})
        return httpx.Response(404, json={"error": {"code": "NOT_FOUND", "message": "Unknown internal route"}})


def _make_settings() -> MCPSettings:
    return MCPSettings(
        mcp_auth_signing_key=SIGNING_KEY,
        mcp_auth_key_version="v1",
        mcp_allowed_origins=["http://localhost:8000", "http://localhost:3000"],
        mcp_service_api_url="http://backend.local/api/v1",
        mcp_max_body_bytes=65_536,
    )


@asynccontextmanager
async def _open_mcp_session(app, token: str, origin: str = "http://localhost:8000") -> AsyncIterator[ClientSession]:
    def client_factory(headers=None, timeout=None, auth=None):
        merged = dict(headers or {})
        merged["Authorization"] = f"Bearer {token}"
        merged["Origin"] = origin
        return httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            headers=merged,
            timeout=timeout,
        )

    async with streamablehttp_client(
        "http://mcp.local/mcp",
        httpx_client_factory=client_factory,
    ) as (read_stream, write_stream, _):
        async with ClientSession(read_stream, write_stream) as session:
            await session.initialize()
            yield session


@pytest.mark.asyncio
async def test_health_origin_and_token_security() -> None:
    app = create_mcp_server(_make_settings(), backend_transport=_FakeBackendTransport())
    async with app.router.lifespan_context(app):
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://mcp.local") as client:
            assert (await client.get("/health/live")).status_code == 200
            assert (await client.get("/health/ready")).status_code == 200

            # Unauthenticated /mcp -> 401
            assert (await client.post("/mcp", json={})).status_code == 401

            # Disallowed Origin -> 403
            valid_tok = _make_token()
            bad_origin = await client.post(
                "/mcp",
                json={},
                headers={"Authorization": f"Bearer {valid_tok}", "Origin": "https://evil.example.com"},
            )
            assert bad_origin.status_code == 403

            # Expired, wrong sig, wrong aud, wrong kid -> 401
            for bad_tok in [
                _make_token(exp_offset=-10),
                _make_token(key="wrong-key"),
                _make_token(aud="wrong-aud"),
                _make_token(iss="wrong-iss"),
                _make_token(kid="v99"),
            ]:
                r = await client.post("/mcp", json={}, headers={"Authorization": f"Bearer {bad_tok}"})
                assert r.status_code == 401


@pytest.mark.asyncio
async def test_mcp_discovers_all_15_tools_and_executes_read_and_write_policies() -> None:
    app = create_mcp_server(_make_settings(), backend_transport=_FakeBackendTransport())
    token = _make_token()

    expected_tools = {
        "get_restaurant",
        "list_restaurants",
        "update_restaurant_details",
        "get_existing_menu",
        "search_menu_items",
        "get_menu_categories",
        "check_duplicate_items",
        "create_menu_draft",
        "update_menu_item",
        "get_menu_item_details",
        "get_menu_summary",
        "get_restaurant_analytics",
        "get_category_summary",
        "get_menu_statistics",
        "get_recent_menu_activity",
    }

    async with app.router.lifespan_context(app):
        async with _open_mcp_session(app, token) as session:
            listed = await session.list_tools()
            names = {t.name for t in listed.tools}
            assert names == expected_tools

            # Invoke all 12 read-only tools via genuine MCP protocol
            item_uuid = str(uuid.uuid4())
            read_calls = [
                ("get_restaurant", {}),
                ("list_restaurants", {"page": 1}),
                ("get_existing_menu", {}),
                ("search_menu_items", {"query": "Paneer"}),
                ("get_menu_categories", {}),
                ("check_duplicate_items", {"candidate_names": ["Paneer Tikka"]}),
                ("get_menu_item_details", {"item_id": item_uuid}),
                ("get_menu_summary", {}),
                ("get_restaurant_analytics", {}),
                ("get_category_summary", {}),
                ("get_menu_statistics", {}),
                ("get_recent_menu_activity", {"limit": 5}),
            ]
            for tool_name, args in read_calls:
                res = await session.call_tool(tool_name, args)
                assert not res.isError, f"Tool {tool_name} failed: {res}"

            # Write tools without approval grant -> error from backend
            write_res = await session.call_tool("update_restaurant_details", {"name": "New Name"})
            assert write_res.isError


@pytest.mark.asyncio
async def test_concurrent_requests_never_leak_tenant_context() -> None:
    app = create_mcp_server(_make_settings(), backend_transport=_FakeBackendTransport())
    rest_a = str(uuid.uuid4())
    rest_b = str(uuid.uuid4())
    tok_a = _make_token(restaurant_id=rest_a)
    tok_b = _make_token(restaurant_id=rest_b)

    async def call_for(tok: str) -> str:
        async with _open_mcp_session(app, tok) as session:
            res = await session.call_tool("get_restaurant", {})
            payload = json.loads(res.content[0].text)  # type: ignore[union-attr]
            return payload["id"]

    async with app.router.lifespan_context(app):
        got_a, got_b = await asyncio.gather(call_for(tok_a), call_for(tok_b))
    assert got_a == rest_a
    assert got_b == rest_b
