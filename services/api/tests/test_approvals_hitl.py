import sys
import uuid
from pathlib import Path
from unittest.mock import patch
import httpx
import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.agent.checkpointer import open_checkpointer
from app.agent.mcp_client import DineFlowMCPClient
from app.ai.providers.groq_provider import GroqProvider
from app.auth.scoped_token import issue_scoped_context_token
from app.core.config import Settings, get_settings
from app.core.exceptions import AppException, ConflictError
from app.models.approval import (
    ApprovalRequest,
    ApprovalStatus,
    assert_valid_approval_transition,
)
from app.models.audit_log import AuditLog
from app.models.menu import MenuItem
from app.models.restaurant import MembershipRole, RestaurantMembership
from app.models.user import User
from app.repositories.agent_repository import AgentRepository
from app.repositories.approval_repository import ApprovalRepository
from app.repositories.audit_repository import AuditRepository
from app.repositories.membership_repository import MembershipRepository
from app.schemas.agent import AssistantChatRequest
from app.schemas.approval import ApprovalDecisionRequest
from app.services.agent_service import AgentService
from app.services.approval_service import ApprovalService

MCP_SERVER_DIR = str(Path(__file__).resolve().parents[2] / "mcp-server")


def _load_mcp_server():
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


async def _setup_restaurant_with_item(client: AsyncClient, email: str):
    reg = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "full_name": "HITL Owner", "password": "StrongPassword123!"},
    )
    assert reg.status_code == 201
    user_id = reg.json()["id"]
    cookies = {"dineflow_session": reg.cookies["dineflow_session"]}

    rest = await client.post(
        "/api/v1/restaurants",
        json={"name": "HITL Spice", "currency": "INR"},
        cookies=cookies,
    )
    rest_id = rest.json()["id"]
    menu = (
        await client.post(
            f"/api/v1/restaurants/{rest_id}/menus",
            json={"name": "Lunch", "currency": "INR"},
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
    return cookies, uuid.UUID(user_id), uuid.UUID(rest_id), uuid.UUID(menu["id"]), uuid.UUID(item["id"])


def test_approval_state_machine_transitions() -> None:
    assert_valid_approval_transition(ApprovalStatus.PENDING, ApprovalStatus.APPROVED)
    assert_valid_approval_transition(ApprovalStatus.PENDING, ApprovalStatus.REJECTED)
    assert_valid_approval_transition(ApprovalStatus.APPROVED, ApprovalStatus.EXECUTING)
    assert_valid_approval_transition(ApprovalStatus.EXECUTING, ApprovalStatus.EXECUTED)

    with pytest.raises(ConflictError):
        assert_valid_approval_transition(ApprovalStatus.EXECUTED, ApprovalStatus.APPROVED)
    with pytest.raises(ConflictError):
        assert_valid_approval_transition(ApprovalStatus.REJECTED, ApprovalStatus.EXECUTING)


@pytest.mark.asyncio
async def test_postgres_checkpointer_does_not_silently_downgrade() -> None:
    bad_settings = Settings(
        langgraph_checkpointer_backend="postgres",
        database_url="sqlite+aiosqlite:///:memory:",
    )
    with pytest.raises(AppException) as exc:
        async with open_checkpointer(bad_settings):
            pass
    assert exc.value.code == "CHECKPOINTER_UNAVAILABLE"


@pytest.mark.asyncio
async def test_hitl_approve_resumes_and_executes_mcp_write_with_idempotency(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    MCPSettings, create_mcp_server = _load_mcp_server()
    cookies, owner_id, rest_id, _, item_id = await _setup_restaurant_with_item(client, "hitl_ok@dineflow.ai")
    settings = get_settings()

    fastapi_app = client._transport.app  # type: ignore[attr-defined]
    mcp_settings = MCPSettings(
        mcp_auth_signing_key=settings.mcp_auth_signing_key,
        mcp_auth_key_version=settings.mcp_auth_key_version,
        mcp_allowed_origins=settings.mcp_allowed_origins,
        mcp_service_api_url="http://test/api/v1",
    )
    mcp_app = create_mcp_server(mcp_settings, backend_transport=httpx.ASGITransport(app=fastapi_app))

    def mcp_httpx_factory(headers=None, timeout=None, auth=None):
        return httpx.AsyncClient(
            transport=httpx.ASGITransport(app=mcp_app),
            headers=headers,
            timeout=timeout,
        )

    tok = issue_scoped_context_token(
        settings,
        user_id=owner_id,
        restaurant_id=rest_id,
        role=MembershipRole.OWNER,
        conversation_id="c1",
        execution_id="e1",
        request_id="r1",
    )
    mcp_settings_client = settings.model_copy(update={"mcp_server_url": "http://mcp.local/mcp"})
    mcp_client = DineFlowMCPClient(
        mcp_settings_client,
        tok,
        httpx_client_factory=mcp_httpx_factory,
    )

    agent_svc = AgentService(
        db=db_session,
        groq_provider=GroqProvider(settings),
        agent_repo=AgentRepository(db_session),
        audit_repo=AuditRepository(db_session),
        settings=settings,
    )

    async with mcp_app.router.lifespan_context(mcp_app):
        # 1. User requests price update -> Graph interrupts!
        chat_res = await agent_svc.run_chat(
            rest_id,
            owner_id,
            AssistantChatRequest(message="Paneer Tikka ka price 220 se 250 kar do."),
            mcp_client=mcp_client,
        )
        assert chat_res.detected_intent == "write_menu_item"
        assert chat_res.execution.status.value == "AWAITING_APPROVAL"
        assert chat_res.approval_request_id is not None
        approval_id = chat_res.approval_request_id

        # 2. Verify DB price is STILL 220.00 before approval
        item_before = (await db_session.execute(select(MenuItem).where(MenuItem.id == item_id))).scalar_one()
        assert str(item_before.price) == "220.00"

        # 3. STAFF cannot approve (403)
        staff_reg = await client.post(
            "/api/v1/auth/register",
            json={"email": "staff_hitl@dineflow.ai", "full_name": "Staff", "password": "StrongPassword123!"},
        )
        staff_cookies = {"dineflow_session": staff_reg.cookies["dineflow_session"]}
        staff_user = (await db_session.execute(select(User).where(User.email == "staff_hitl@dineflow.ai"))).scalar_one()
        db_session.add(RestaurantMembership(user_id=staff_user.id, restaurant_id=rest_id, role=MembershipRole.STAFF))
        await db_session.commit()

        staff_try = await client.post(
            f"/api/v1/restaurants/{rest_id}/approvals/{approval_id}/decision",
            json={"decision": "approve"},
            cookies=staff_cookies,
        )
        assert staff_try.status_code == 403

        # 4. OWNER approves -> Graph resumes & executes update_menu_item through real MCP Server!
        approval_svc = ApprovalService(
            db=db_session,
            settings=settings,
            approval_repo=ApprovalRepository(db_session),
            agent_repo=AgentRepository(db_session),
            membership_repo=MembershipRepository(db_session),
            audit_repo=AuditRepository(db_session),
        )
        decision_res = await approval_svc.decide_and_resume(
            rest_id,
            approval_id,
            owner_id,
            ApprovalDecisionRequest(decision="approve"),
            mcp_client=mcp_client,
        )
        assert decision_res.approval.status == ApprovalStatus.EXECUTED
        assert decision_res.execution_status == "COMPLETED"

        # 5. Verify DB price is now 250.00 and only ONE ApprovalRequest exists (no re-entry duplicate)
        item_after = (
            await db_session.execute(
                select(MenuItem).where(MenuItem.id == item_id).execution_options(populate_existing=True)
            )
        ).scalar_one()
        assert str(item_after.price) == "250.00"

        all_approvals = (
            await db_session.execute(select(ApprovalRequest).where(ApprovalRequest.restaurant_id == rest_id))
        ).scalars().all()
        assert len(all_approvals) == 1
        assert all_approvals[0].grant_consumed_at is not None

        # 6. Duplicate decision / replay rejected
        with pytest.raises(ConflictError):
            await approval_svc.decide_and_resume(
                rest_id,
                approval_id,
                owner_id,
                ApprovalDecisionRequest(decision="approve"),
                mcp_client=mcp_client,
            )

        # 7. Audit logs recorded
        actions = {
            log.action
            for log in (await db_session.execute(select(AuditLog).where(AuditLog.restaurant_id == rest_id))).scalars().all()
        }
        assert {"approval.created", "approval.approved", "approval.grant_issued", "approval.executed"}.issubset(actions)


@pytest.mark.asyncio
async def test_hitl_reject_resumes_without_write_and_stale_data_is_blocked(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    cookies, owner_id, rest_id, _, item_id = await _setup_restaurant_with_item(client, "hitl_rej@dineflow.ai")
    settings = get_settings()

    agent_svc = AgentService(
        db=db_session,
        groq_provider=GroqProvider(settings),
        agent_repo=AgentRepository(db_session),
        audit_repo=AuditRepository(db_session),
        settings=settings,
    )
    approval_svc = ApprovalService(
        db=db_session,
        settings=settings,
        approval_repo=ApprovalRepository(db_session),
        agent_repo=AgentRepository(db_session),
        membership_repo=MembershipRepository(db_session),
        audit_repo=AuditRepository(db_session),
    )

    # 1. Request phone update -> Reject
    with patch("app.services.agent_service.DineFlowMCPClient", return_value=None):
        chat_rej = await agent_svc.run_chat(
            rest_id,
            owner_id,
            AssistantChatRequest(message="Restaurant ka contact number update karke 9876543210 kar do."),
            use_mcp=False,
        )
    assert chat_rej.approval_request_id is not None

    rej_res = await approval_svc.decide_and_resume(
        rest_id,
        chat_rej.approval_request_id,
        owner_id,
        ApprovalDecisionRequest(decision="reject", reason="Wrong number"),
    )
    assert rej_res.approval.status == ApprovalStatus.REJECTED
    assert rej_res.execution_status == "REJECTED"

    # 2. Stale data check: propose price update, mutate item price underneath, then approve
    chat_stale = await agent_svc.run_chat(
        rest_id,
        owner_id,
        AssistantChatRequest(message="Update Paneer Tikka price to 260"),
        use_mcp=False,
    )
    assert chat_stale.approval_request_id is not None

    item = (await db_session.execute(select(MenuItem).where(MenuItem.id == item_id))).scalar_one()
    item.price = item.price + 10
    await db_session.commit()

    stale_res = await approval_svc.decide_and_resume(
        rest_id,
        chat_stale.approval_request_id,
        owner_id,
        ApprovalDecisionRequest(decision="approve"),
    )
    assert stale_res.approval.status == ApprovalStatus.FAILED
    assert "stale" in (stale_res.approval.failure_reason or "").lower()
