import uuid
import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.audit_log import AuditLog
from app.models.restaurant import MembershipRole, RestaurantMembership
from app.models.user import User


async def _setup_restaurant(client: AsyncClient, email: str) -> tuple[dict[str, str], str]:
    reg = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "full_name": "Test Owner", "password": "StrongPassword123!"},
    )
    assert reg.status_code == 201
    cookies = {"dineflow_session": reg.cookies["dineflow_session"]}
    rest = await client.post(
        "/api/v1/restaurants",
        json={"name": "Tandoor House", "currency": "INR"},
        cookies=cookies,
    )
    assert rest.status_code == 201
    return cookies, rest.json()["id"]


@pytest.mark.asyncio
async def test_full_menu_category_item_variant_workflow(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    cookies, rest_id = await _setup_restaurant(client, "menuowner@dineflow.ai")

    # 1. Create Menu (defaults to DRAFT)
    menu_resp = await client.post(
        f"/api/v1/restaurants/{rest_id}/menus",
        json={"name": "Lunch Menu", "description": "Daily lunch", "currency": "INR"},
        cookies=cookies,
    )
    assert menu_resp.status_code == 201
    menu = menu_resp.json()
    assert menu["status"] == "DRAFT"
    menu_id = menu["id"]

    # 2. Publish Menu
    pub = await client.patch(
        f"/api/v1/restaurants/{rest_id}/menus/{menu_id}",
        json={"status": "PUBLISHED"},
        cookies=cookies,
    )
    assert pub.status_code == 200
    assert pub.json()["status"] == "PUBLISHED"

    # 3. Create Categories & Reorder
    cat1 = (
        await client.post(
            f"/api/v1/restaurants/{rest_id}/menus/{menu_id}/categories",
            json={"name": "Starters", "display_order": 0},
            cookies=cookies,
        )
    ).json()
    cat2 = (
        await client.post(
            f"/api/v1/restaurants/{rest_id}/menus/{menu_id}/categories",
            json={"name": "Mains", "display_order": 1},
            cookies=cookies,
        )
    ).json()

    reordered = await client.put(
        f"/api/v1/restaurants/{rest_id}/menus/{menu_id}/categories/reorder",
        json={"ordered_category_ids": [cat2["id"], cat1["id"]]},
        cookies=cookies,
    )
    assert reordered.status_code == 200
    assert [c["name"] for c in reordered.json()] == ["Mains", "Starters"]

    # 4. Create Menu Item (with negative price rejection first)
    bad_price = await client.post(
        f"/api/v1/restaurants/{rest_id}/menus/{menu_id}/items",
        json={
            "category_id": cat1["id"],
            "name": "Bad Item",
            "price": "-10.00",
        },
        cookies=cookies,
    )
    assert bad_price.status_code == 422

    item_resp = await client.post(
        f"/api/v1/restaurants/{rest_id}/menus/{menu_id}/items",
        json={
            "category_id": cat1["id"],
            "name": "Paneer Tikka",
            "description": "Chargrilled cottage cheese",
            "price": "220.00",
            "dietary_label": "vegetarian",
            "is_available": True,
        },
        cookies=cookies,
    )
    assert item_resp.status_code == 201
    item = item_resp.json()
    assert item["price"] == "220.00"
    assert item["currency"] == "INR"
    item_id = item["id"]

    # 5. Add Variant
    var_resp = await client.post(
        f"/api/v1/restaurants/{rest_id}/menus/{menu_id}/items/{item_id}/variants",
        json={"name": "Family Pack", "price": "380.00"},
        cookies=cookies,
    )
    assert var_resp.status_code == 201
    assert var_resp.json()["price"] == "380.00"

    # 6. Toggle availability & update price
    avail_resp = await client.patch(
        f"/api/v1/restaurants/{rest_id}/menus/{menu_id}/items/{item_id}/availability",
        json={"is_available": False},
        cookies=cookies,
    )
    assert avail_resp.status_code == 200
    assert avail_resp.json()["is_available"] is False

    upd_resp = await client.patch(
        f"/api/v1/restaurants/{rest_id}/menus/{menu_id}/items/{item_id}",
        json={"price": "240.50"},
        cookies=cookies,
    )
    assert upd_resp.status_code == 200
    assert upd_resp.json()["price"] == "240.50"

    # 7. Search & Filter
    search_resp = await client.get(
        f"/api/v1/restaurants/{rest_id}/menus/{menu_id}/items",
        params={"search": "Paneer", "category_id": cat1["id"], "is_available": False},
        cookies=cookies,
    )
    assert search_resp.status_code == 200
    assert search_resp.json()["meta"]["total"] == 1
    assert len(search_resp.json()["items"][0]["variants"]) == 1

    # 8. Audit logs exist
    logs = (await db_session.execute(select(AuditLog))).scalars().all()
    actions = {log.action for log in logs}
    assert {"menu.created", "category.reordered", "menu_item.created", "menu_variant.created"}.issubset(actions)


@pytest.mark.asyncio
async def test_staff_rbac_and_cross_restaurant_menu_isolation(
    client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    owner_cookies, rest_a_id = await _setup_restaurant(client, "owner_iso@dineflow.ai")
    menu = (
        await client.post(
            f"/api/v1/restaurants/{rest_a_id}/menus",
            json={"name": "Dinner", "currency": "INR"},
            cookies=owner_cookies,
        )
    ).json()
    cat = (
        await client.post(
            f"/api/v1/restaurants/{rest_a_id}/menus/{menu['id']}/categories",
            json={"name": "Curries"},
            cookies=owner_cookies,
        )
    ).json()
    item = (
        await client.post(
            f"/api/v1/restaurants/{rest_a_id}/menus/{menu['id']}/items",
            json={"category_id": cat["id"], "name": "Dal Makhani", "price": "190.00"},
            cookies=owner_cookies,
        )
    ).json()

    # Register Staff user and assign STAFF role to Restaurant A
    staff_reg = await client.post(
        "/api/v1/auth/register",
        json={"email": "staff_iso@dineflow.ai", "full_name": "Staff User", "password": "StrongPassword123!"},
    )
    staff_cookies = {"dineflow_session": staff_reg.cookies["dineflow_session"]}
    staff_user = (
        await db_session.execute(select(User).where(User.email == "staff_iso@dineflow.ai"))
    ).scalar_one()
    db_session.add(
        RestaurantMembership(
            user_id=staff_user.id,
            restaurant_id=uuid.UUID(rest_a_id),
            role=MembershipRole.STAFF,
        )
    )
    await db_session.commit()

    # STAFF can toggle availability
    toggle = await client.patch(
        f"/api/v1/restaurants/{rest_a_id}/menus/{menu['id']}/items/{item['id']}/availability",
        json={"is_available": False},
        cookies=staff_cookies,
    )
    assert toggle.status_code == 200

    # STAFF cannot delete menu or edit item price
    del_menu = await client.delete(
        f"/api/v1/restaurants/{rest_a_id}/menus/{menu['id']}",
        cookies=staff_cookies,
    )
    assert del_menu.status_code == 403

    edit_item = await client.patch(
        f"/api/v1/restaurants/{rest_a_id}/menus/{menu['id']}/items/{item['id']}",
        json={"price": "1.00"},
        cookies=staff_cookies,
    )
    assert edit_item.status_code == 403

    # Outsider cannot access Restaurant A's menu
    outsider_cookies, _ = await _setup_restaurant(client, "outsider@dineflow.ai")
    outsider_get = await client.get(
        f"/api/v1/restaurants/{rest_a_id}/menus/{menu['id']}",
        cookies=outsider_cookies,
    )
    assert outsider_get.status_code == 403
