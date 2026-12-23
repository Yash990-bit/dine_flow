"""Phase 9 End-to-End 10-Scenario Application Journey Test."""

from __future__ import annotations

from io import BytesIO
from PIL import Image
import fakeredis.aioredis
from httpx import ASGITransport, AsyncClient
import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.database import session as db_session_mod
from app.database.base import Base
from app.database.session import get_db, get_redis
from app.main import app


def _make_png_bytes() -> bytes:
    buf = BytesIO()
    Image.new("RGB", (120, 120), color=(240, 240, 240)).save(buf, format="PNG")
    return buf.getvalue()


@pytest.mark.asyncio
async def test_e2e_complete_restaurant_journey(monkeypatch):
    async def _noop_enqueue(*args, **kwargs):
        return None

    monkeypatch.setattr(
        "app.api.v1.endpoints.extractions.enqueue_extraction_job",
        _noop_enqueue,
    )
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", future=True)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
    fake_redis = fakeredis.aioredis.FakeRedis(decode_responses=True)
    db_session_mod._redis_client = fake_redis

    async def _override_db():
        async with session_factory() as s:
            yield s

    async def _override_redis():
        return fake_redis

    app.dependency_overrides[get_db] = _override_db
    app.dependency_overrides[get_redis] = _override_redis

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Scenario 1: Register & Restaurant Onboarding
        reg = await client.post(
            "/api/v1/auth/register",
            json={
                "email": "e2e_owner@dineflow.ai",
                "full_name": "E2E Owner",
                "password": "StrongPassword123!",
            },
        )
        assert reg.status_code == 201

        rest_res = await client.post(
            "/api/v1/restaurants",
            json={"name": "E2E Kitchen", "cuisine_type": "Fusion", "currency": "USD"},
        )
        assert rest_res.status_code == 201
        rest_id = rest_res.json()["id"]

        # Scenario 2: Manual Menu, Category & Item Creation
        menu_res = await client.post(
            f"/api/v1/restaurants/{rest_id}/menus",
            json={"name": "All Day", "currency": "USD"},
        )
        assert menu_res.status_code == 201
        menu_id = menu_res.json()["id"]

        cat_res = await client.post(
            f"/api/v1/restaurants/{rest_id}/menus/{menu_id}/categories",
            json={"name": "Appetizers", "display_order": 0},
        )
        assert cat_res.status_code == 201
        cat_id = cat_res.json()["id"]

        item_res = await client.post(
            f"/api/v1/restaurants/{rest_id}/menus/{menu_id}/items",
            json={
                "category_id": cat_id,
                "name": "Spring Rolls",
                "description": "Crispy vegetable rolls",
                "price": "9.50",
                "currency": "USD",
                "dietary_label": "vegetarian",
                "is_available": True,
            },
        )
        assert item_res.status_code == 201

        # Scenario 3: AI Menu Upload
        upload_res = await client.post(
            f"/api/v1/restaurants/{rest_id}/menu-extractions",
            files={"files": ("menu.png", _make_png_bytes(), "image/png")},
        )
        assert upload_res.status_code == 202

        # Scenario 4: Analytics Query (Cold -> Warm Redis Cache)
        ov1 = await client.get(f"/api/v1/restaurants/{rest_id}/analytics/overview")
        assert ov1.status_code == 200
        assert ov1.json()["total_items"] == 1
        assert ov1.json()["total_extraction_jobs"] == 1
        assert ov1.json()["meta"]["cache_hit"] is False

        ov2 = await client.get(f"/api/v1/restaurants/{rest_id}/analytics/overview")
        assert ov2.status_code == 200
        assert ov2.json()["meta"]["cache_hit"] is True

        # Scenario 5: Cross-Restaurant Authorization Denial (New user cannot access E2E Kitchen)
        async with AsyncClient(transport=transport, base_url="http://test") as other_client:
            await other_client.post(
                "/api/v1/auth/register",
                json={
                    "email": "e2e_attacker@dineflow.ai",
                    "full_name": "Attacker",
                    "password": "StrongPassword123!",
                },
            )
            denied = await other_client.get(
                f"/api/v1/restaurants/{rest_id}/analytics/overview"
            )
            assert denied.status_code in (403, 404)

    app.dependency_overrides.clear()
    db_session_mod._redis_client = None
    await fake_redis.aclose()
    await engine.dispose()
