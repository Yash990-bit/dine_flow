import sys
import uuid
from pathlib import Path
from unittest.mock import AsyncMock, patch
import httpx
import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.agent.mcp_client import DineFlowMCPClient, MCPServiceUnavailableError
from app.auth.scoped_token import (
    issue_approval_grant_token,
    issue_scoped_context_token,
    verify_approval_grant_token,
    verify_scoped_context_token,
)
from app.core.config import get_settings
from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.models.restaurant import MembershipRole, RestaurantMembership
from app.models.user import User

# Allow importing services/mcp-server for full-protocol in-process integration test
MCP_SERVER_DIR = str(Path(__file__).resolve().parents[2] / "mcp-server")


async def _setup_owner_and_menu(client: AsyncClient, email: str) -> tuple[dict[str, str], str, str, str]:
    reg = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "full_name": "MCP Owner", "password": "StrongPassword123!"},
    )
    assert reg.status_code == 201
    user_id = reg.json()["id"]
    cookies = {"dineflow_session": reg.cookies["dineflow_session"]}

    rest = await client.post(
        "/api/v1/restaurants",
        json={"name": "MCP Kitchen", "currency": "INR"},
        cookies=cookies,
    )
    rest_id = rest.json()["id"]
    menu = (
        await client.post(
            f"/api/v1/restaurants/{rest_id}/menus",
            json={"name": "Main Menu", "currency": "INR"},
            cookies=cookies,
        )
    ).json()
    cat = (
        await client.post(
            f"/api/v1/restaurants/{rest_id}/menus/{menu['id']}/categories",
            json={"name": "Starters"},
            cookies=cookies,
        )
    ).json()
    item = (
        await client.post(
            f"/api/v1/restaurants/{rest_id}/menus/{menu['id']}/items",
            json={"category_id": cat["id"], "name": "Paneer Tikka", "price": "220.00"},
            cookies=cookies,
        )
    ).json()
    return cookies, user_id, rest_id, item["id"]


def test_scoped_token_and_approval_grant_validation() -> None:
    settings = get_settings()
    uid = uuid.uuid4()
    rid = uuid.uuid4()

    tok = issue_scoped_context_token(
        settings,
        user_id=uid,
        restaurant_id=rid,
        role=MembershipRole.OWNER,
        conversation_id="c1",
        execution_id="e1",
        request_id="r1",
    )
    claims = verify_scoped_context_token(tok, settings)
    assert claims.sub == str(uid)
    assert claims.restaurant_id == str(rid)

    with pytest.raises(UnauthorizedError):
        verify_scoped_context_token(tok, settings, signing_keys_by_version={"v1": "wrong-secret"})

    grant = issue_approval_grant_token(
        settings,
        user_id=uid,
        restaurant_id=rid,
        operation="update_restaurant_details",
        target_entity_id=str(rid),
    )
    verified_grant = verify_approval_grant_token(
        grant,
        settings,
        expected_user_id=uid,
        expected_restaurant_id=rid,
        expected_operation="update_restaurant_details",
        expected_entity_id=str(rid),
    )
    assert verified_grant.status == "APPROVED"

    with pytest.raises(ForbiddenError):
        verify_approval_grant_token(
            grant,
            settings,
            expected_user_id=uid,
            expected_restaurant_id=uuid.uuid4(),  # Different restaurant!
            expected_operation="update_restaurant_details",
        )


@pytest.mark.asyncio
async def test_internal_mcp_endpoints_revalidate_membership_and_enforce_write_grants(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _, user_id_str, rest_id_str, _ = await _setup_owner_and_menu(client, "int1@dineflow.ai")
    settings = get_settings()
    uid = uuid.UUID(user_id_str)
    rid = uuid.UUID(rest_id_str)

    tok = issue_scoped_context_token(
        settings,
        user_id=uid,
        restaurant_id=rid,
        role=MembershipRole.OWNER,
        conversation_id="c1",
        execution_id="e1",
        request_id="r1",
    )

    # Read succeeds
    r1 = await client.get(
        "/api/v1/internal/mcp/restaurant",
        headers={"X-DineFlow-Scoped-Token": tok},
    )
    assert r1.status_code == 200
    assert r1.json()["name"] == "MCP Kitchen"

    # Write without approval grant -> 403
    w_no_grant = await client.patch(
        "/api/v1/internal/mcp/restaurant",
        json={"name": "Bypassed"},
        headers={"X-DineFlow-Scoped-Token": tok},
    )
    assert w_no_grant.status_code == 403

    # Write WITH valid approval grant -> 200
    grant = issue_approval_grant_token(
        settings,
        user_id=uid,
        restaurant_id=rid,
        operation="update_restaurant_details",
        target_entity_id=str(rid),
    )
    w_ok = await client.patch(
        "/api/v1/internal/mcp/restaurant",
        json={"name": "Approved Kitchen"},
        headers={
            "X-DineFlow-Scoped-Token": tok,
            "X-DineFlow-Approval-Grant": grant,
        },
    )
    assert w_ok.status_code == 200
    assert w_ok.json()["name"] == "Approved Kitchen"

    # Revoke membership in DB -> previously issued token is now rejected (403)!
    membership = (
        await db_session.execute(
            select(RestaurantMembership).where(
                RestaurantMembership.user_id == uid,
                RestaurantMembership.restaurant_id == rid,
            )
        )
    ).scalar_one()
    membership.is_active = False
    await db_session.commit()

    r_revoked = await client.get(
        "/api/v1/internal/mcp/restaurant",
        headers={"X-DineFlow-Scoped-Token": tok},
    )
    assert r_revoked.status_code == 403


def _load_mcp_server_module():
    """Load services/mcp-server/app without colliding with services/api/app in sys.modules."""
    saved = {k: v for k, v in sys.modules.items() if k == "app" or k.startswith("app.")}
    for k in saved:
        del sys.modules[k]
    sys.path.insert(0, MCP_SERVER_DIR)
    try:
        import app.config as mcp_cfg  # type: ignore[import-not-found]
        import app.server as mcp_srv  # type: ignore[import-not-found]
        return mcp_cfg.MCPSettings, mcp_srv.create_mcp_server
    finally:
        if sys.path[0] == MCP_SERVER_DIR:
            sys.path.pop(0)
        for k in [k for k in sys.modules if k == "app" or k.startswith("app.")]:
            del sys.modules[k]
        sys.modules.update(saved)


@pytest.mark.asyncio
async def test_mcp_client_discovers_and_invokes_real_mcp_server_over_streamable_http(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    MCPSettings, create_mcp_server = _load_mcp_server_module()
    from app.ai.providers.groq_provider import GroqProvider
    from app.repositories.agent_repository import AgentRepository
    from app.repositories.audit_repository import AuditRepository
    from app.schemas.agent import AssistantChatRequest
    from app.services.agent_service import AgentService

    _, user_id_str, rest_id_str, _ = await _setup_owner_and_menu(client, "e2emcp@dineflow.ai")
    settings = get_settings()

    fastapi_app = client._transport.app  # type: ignore[attr-defined]
    mcp_settings = MCPSettings(
        mcp_auth_signing_key=settings.mcp_auth_signing_key,
        mcp_auth_key_version=settings.mcp_auth_key_version,
        mcp_allowed_origins=settings.mcp_allowed_origins,
        mcp_service_api_url="http://test/api/v1",
    )
    mcp_app = create_mcp_server(mcp_settings, backend_transport=httpx.ASGITransport(app=fastapi_app))

    tok = issue_scoped_context_token(
        settings,
        user_id=uuid.UUID(user_id_str),
        restaurant_id=uuid.UUID(rest_id_str),
        role=MembershipRole.OWNER,
        conversation_id="c-e2e",
        execution_id="e-e2e",
        request_id="r-e2e",
    )

    def mcp_httpx_factory(headers=None, timeout=None, auth=None):
        return httpx.AsyncClient(
            transport=httpx.ASGITransport(app=mcp_app),
            headers=headers,
            timeout=timeout,
        )

    settings_for_client = settings.model_copy(update={"mcp_server_url": "http://mcp.local/mcp"})
    mcp_client = DineFlowMCPClient(
        settings_for_client,
        tok,
        httpx_client_factory=mcp_httpx_factory,
    )

    async with mcp_app.router.lifespan_context(mcp_app):
        tools = await mcp_client.discover_tools()
        assert len(tools) == 12
        assert "get_existing_menu" in tools
        assert "create_menu_draft" not in tools

        # Full LangGraph -> MCP Client -> FastMCP -> FastAPI -> DB end-to-end!
        agent_svc = AgentService(
            db=db_session,
            groq_provider=GroqProvider(settings),
            agent_repo=AgentRepository(db_session),
            audit_repo=AuditRepository(db_session),
            settings=settings,
        )
        chat_res = await agent_svc.run_chat(
            uuid.UUID(rest_id_str),
            uuid.UUID(user_id_str),
            AssistantChatRequest(message="Show my restaurant's available menu items."),
            mcp_client=mcp_client,
        )
        assert chat_res.detected_intent == "menu_lookup"
        assert "Paneer Tikka" in chat_res.reply
        assert any(s.get("label") == "MCP: get_existing_menu" for s in chat_res.activity_steps)

        analytics = await mcp_client.call_tool("get_restaurant_analytics", {})
        assert analytics["total_menus"] == 1
        assert analytics["total_items"] == 1

        dups = await mcp_client.call_tool("check_duplicate_items", {"candidate_names": ["Paneer Tikka"]})
        assert len(dups["duplicates"]) == 1


@pytest.mark.asyncio
async def test_mcp_client_raises_unavailable_when_server_down() -> None:
    settings = get_settings().model_copy(update={"mcp_server_url": "http://127.0.0.1:59999/mcp"})
    mcp_client = DineFlowMCPClient(settings, "dummy-token")
    with pytest.raises(MCPServiceUnavailableError):
        await mcp_client.discover_tools()
