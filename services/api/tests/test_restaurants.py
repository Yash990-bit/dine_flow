import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.audit_log import AuditLog


async def _register_and_get_cookie(
    client: AsyncClient, email: str, name: str
) -> dict[str, str]:
    resp = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "full_name": name, "password": "StrongPassword123!"},
    )
    assert resp.status_code == 201
    return {"dineflow_session": resp.cookies["dineflow_session"]}


@pytest.mark.asyncio
async def test_restaurant_create_list_update_overview_and_audit(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    cookies = await _register_and_get_cookie(client, "owner1@dineflow.ai", "Owner One")

    create_resp = await client.post(
        "/api/v1/restaurants",
        json={
            "name": "Spice Route",
            "cuisine_type": "Indian",
            "currency": "INR",
            "city": "Bengaluru",
            "timezone": "Asia/Kolkata",
        },
        cookies=cookies,
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    assert created["name"] == "Spice Route"
    assert created["role"] == "OWNER"
    assert created["currency"] == "INR"
    restaurant_id = created["id"]

    # List
    list_resp = await client.get("/api/v1/restaurants", cookies=cookies)
    assert list_resp.status_code == 200
    assert list_resp.json()["meta"]["total"] == 1
    assert list_resp.json()["items"][0]["id"] == restaurant_id

    # Update
    patch_resp = await client.patch(
        f"/api/v1/restaurants/{restaurant_id}",
        json={"city": "Mumbai", "phone": "+91-9999999999"},
        cookies=cookies,
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["city"] == "Mumbai"

    # Overview
    overview = await client.get(
        f"/api/v1/restaurants/{restaurant_id}/overview",
        cookies=cookies,
    )
    assert overview.status_code == 200
    assert overview.json()["total_menus"] == 0
    assert overview.json()["total_items"] == 0

    # Audit logs recorded
    logs = (
        await db_session.execute(
            select(AuditLog).where(AuditLog.action.in_(["restaurant.created", "restaurant.updated"]))
        )
    ).scalars().all()
    assert len(logs) == 2


@pytest.mark.asyncio
async def test_restaurant_cross_tenant_isolation(client: AsyncClient) -> None:
    owner_a = await _register_and_get_cookie(client, "a@dineflow.ai", "Owner A")
    owner_b = await _register_and_get_cookie(client, "b@dineflow.ai", "Owner B")

    r = await client.post(
        "/api/v1/restaurants",
        json={"name": "A Kitchen", "currency": "USD"},
        cookies=owner_a,
    )
    assert r.status_code == 201
    rest_a_id = r.json()["id"]

    # Owner B cannot list, get, or update Restaurant A
    list_b = await client.get("/api/v1/restaurants", cookies=owner_b)
    assert list_b.status_code == 200
    assert list_b.json()["meta"]["total"] == 0

    get_b = await client.get(f"/api/v1/restaurants/{rest_a_id}", cookies=owner_b)
    assert get_b.status_code == 403

    patch_b = await client.patch(
        f"/api/v1/restaurants/{rest_a_id}",
        json={"name": "Hijacked"},
        cookies=owner_b,
    )
    assert patch_b.status_code == 403
