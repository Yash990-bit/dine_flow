import uuid
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch
import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from app.ai.schemas.extraction import (
    ExtractedMenuCategory,
    ExtractedMenuDocument,
    ExtractedMenuItem,
)
from app.models.extraction import (
    ExtractionJobStatus,
    MenuExtractionJob,
    MenuExtractionResult,
)
from app.models.menu import DietaryLabel


async def _setup_restaurant_with_menu(client: AsyncClient, email: str) -> tuple[dict[str, str], str, str]:
    reg = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "full_name": "Agent Owner", "password": "StrongPassword123!"},
    )
    assert reg.status_code == 201
    cookies = {"dineflow_session": reg.cookies["dineflow_session"]}
    rest = await client.post(
        "/api/v1/restaurants",
        json={"name": "Agent Bistro", "currency": "INR"},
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
    await client.post(
        f"/api/v1/restaurants/{rest_id}/menus/{menu['id']}/items",
        json={
            "category_id": cat["id"],
            "name": "Paneer Tikka",
            "price": "220.00",
            "dietary_label": "vegetarian",
            "is_available": True,
        },
        cookies=cookies,
    )
    return cookies, rest_id, menu["id"]


@pytest.mark.asyncio
async def test_langgraph_agent_routes_menu_lookup_and_persists_history(
    client: AsyncClient,
) -> None:
    cookies, rest_id, _ = await _setup_restaurant_with_menu(client, "agent1@dineflow.ai")

    with patch("app.services.agent_service.DineFlowMCPClient", return_value=None):
        resp1 = await client.post(
            f"/api/v1/restaurants/{rest_id}/assistant/chat",
            json={"message": "Show my restaurant's available menu items."},
            cookies=cookies,
        )
    assert resp1.status_code == 200
    body1 = resp1.json()
    assert body1["detected_intent"] == "menu_lookup"
    assert "Paneer Tikka" in body1["reply"]
    step_names = [s["step"] for s in body1["activity_steps"]]
    assert "existing_menu_retrieval" in step_names
    assert "extraction_context_loader" not in step_names  # Conditional routing!

    conv_id = body1["conversation_id"]

    # Continue same conversation with a summary query
    with patch("app.services.agent_service.DineFlowMCPClient", return_value=None):
        resp2 = await client.post(
            f"/api/v1/restaurants/{rest_id}/assistant/chat",
            json={
                "message": "Show my menu statistics.",
                "conversation_id": conv_id,
            },
            cookies=cookies,
        )
    assert resp2.status_code == 200
    assert resp2.json()["conversation_id"] == conv_id
    assert resp2.json()["detected_intent"] == "restaurant_summary"

    # Verify conversation history endpoint
    hist = await client.get(
        f"/api/v1/restaurants/{rest_id}/assistant/conversations/{conv_id}",
        cookies=cookies,
    )
    assert hist.status_code == 200
    assert len(hist.json()["executions"]) == 2


@pytest.mark.asyncio
async def test_langgraph_agent_extraction_and_duplicate_detection(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    cookies, rest_id, _ = await _setup_restaurant_with_menu(client, "agent2@dineflow.ai")

    me = await client.get("/api/v1/auth/me", cookies=cookies)
    user_id = uuid.UUID(me.json()["user"]["id"])

    # Seed an extraction job with a duplicate item ("Paneer Tikka") and missing price item
    job = MenuExtractionJob(
        restaurant_id=uuid.UUID(rest_id),
        created_by_user_id=user_id,
        status=ExtractionJobStatus.NEEDS_REVIEW,
        page_count=1,
        batch_count=1,
        completed_batches=1,
        model_id="qwen/qwen3.8-27b",
        prompt_version="v1.0.0",
    )
    db_session.add(job)
    await db_session.flush()

    draft = ExtractedMenuDocument(
        menu_name="Uploaded Menu",
        currency="INR",
        categories=[
            ExtractedMenuCategory(
                name="Starters",
                page_number=1,
                items=[
                    ExtractedMenuItem(
                        name="Paneer Tikka",
                        price="230.00",
                        dietary_label=DietaryLabel.VEGETARIAN,
                    ),
                    ExtractedMenuItem(
                        name="Mystery Kebab",
                        price=None,
                        needs_review=True,
                        review_flags=["PRICE_UNREADABLE"],
                    ),
                ],
            )
        ],
    )
    db_session.add(
        MenuExtractionResult(
            restaurant_id=uuid.UUID(rest_id),
            extraction_job_id=job.id,
            model_id="qwen/qwen3.8-27b",
            prompt_version="v1.0.0",
            validated_draft=draft.model_dump(mode="json"),
            item_count=2,
            needs_review_count=1,
        )
    )
    await db_session.commit()

    # Ask to compare & find duplicates
    with patch("app.services.agent_service.DineFlowMCPClient", return_value=None):
        dup_resp = await client.post(
            f"/api/v1/restaurants/{rest_id}/assistant/chat",
            json={
                "message": "Compare my uploaded menu and find duplicate items.",
                "extraction_job_id": str(job.id),
            },
            cookies=cookies,
        )
    assert dup_resp.status_code == 200
    dup_body = dup_resp.json()
    assert dup_body["detected_intent"] == "duplicate_check"
    assert len(dup_body["duplicate_candidates"]) == 1
    assert dup_body["duplicate_candidates"][0]["candidate_name"] == "Paneer Tikka"

    # Cross-tenant isolation: another user cannot access this restaurant's assistant
    outsider_cookies, _, _ = await _setup_restaurant_with_menu(client, "outsider_ag@dineflow.ai")
    forbidden = await client.post(
        f"/api/v1/restaurants/{rest_id}/assistant/chat",
        json={"message": "Show menu items"},
        cookies=outsider_cookies,
    )
    assert forbidden.status_code == 403
