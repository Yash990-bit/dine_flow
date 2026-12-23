"""Phase 8 tests: SQL analytics aggregations, Redis caching, invalidation, and tenant isolation."""

from __future__ import annotations

from decimal import Decimal
import uuid

import fakeredis.aioredis
from httpx import ASGITransport, AsyncClient
import pytest
from redis.exceptions import RedisError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.cache.analytics_cache import AnalyticsCache, get_analytics_cache
from app.core.security import hash_password
from app.database import session as db_session_mod
from app.database.base import Base
from app.database.session import get_db, get_redis
from app.main import app
from app.models.menu import DietaryLabel, Menu, MenuCategory, MenuItem, MenuStatus
from app.models.restaurant import MembershipRole, Restaurant, RestaurantMembership
from app.models.user import User
from app.services.analytics_service import AnalyticsService


@pytest.fixture()
async def analytics_env():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", future=True)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(
        bind=engine, class_=AsyncSession, expire_on_commit=False
    )
    fake_redis = fakeredis.aioredis.FakeRedis(decode_responses=True)
    db_session_mod._redis_client = fake_redis
    get_analytics_cache().reset_metrics()

    async def _override_db():
        async with session_factory() as s:
            yield s

    async def _override_redis():
        return fake_redis

    app.dependency_overrides[get_db] = _override_db
    app.dependency_overrides[get_redis] = _override_redis

    yield session_factory, fake_redis

    app.dependency_overrides.clear()
    db_session_mod._redis_client = None
    await fake_redis.aclose()
    await engine.dispose()


async def _seed_two_tenants(session_factory):
    async with session_factory() as db:
        owner_a = User(
            email="owner_a@dineflow.ai",
            password_hash=hash_password("Pass1234!"),
            full_name="Owner A",
        )
        owner_b = User(
            email="owner_b@dineflow.ai",
            password_hash=hash_password("Pass1234!"),
            full_name="Owner B",
        )
        db.add_all([owner_a, owner_b])
        await db.flush()

        rest_a = Restaurant(name="Bistro Alpha", slug="bistro-alpha", currency="USD")
        rest_b = Restaurant(name="Curry Beta", slug="curry-beta", currency="INR")
        db.add_all([rest_a, rest_b])
        await db.flush()

        db.add_all(
            [
                RestaurantMembership(
                    user_id=owner_a.id, restaurant_id=rest_a.id, role=MembershipRole.OWNER
                ),
                RestaurantMembership(
                    user_id=owner_b.id, restaurant_id=rest_b.id, role=MembershipRole.OWNER
                ),
            ]
        )

        menu_a = Menu(
            restaurant_id=rest_a.id,
            name="Dinner",
            currency="USD",
            status=MenuStatus.PUBLISHED,
        )
        menu_b = Menu(
            restaurant_id=rest_b.id,
            name="Lunch",
            currency="INR",
            status=MenuStatus.DRAFT,
        )
        db.add_all([menu_a, menu_b])
        await db.flush()

        cat_a = MenuCategory(
            restaurant_id=rest_a.id, menu_id=menu_a.id, name="Mains", display_order=0
        )
        cat_b = MenuCategory(
            restaurant_id=rest_b.id, menu_id=menu_b.id, name="Thali", display_order=0
        )
        db.add_all([cat_a, cat_b])
        await db.flush()

        # 10 items in Restaurant A (8 available, 2 unavailable, 2 missing description, USD + 1 EUR item)
        for i in range(10):
            db.add(
                MenuItem(
                    restaurant_id=rest_a.id,
                    menu_id=menu_a.id,
                    category_id=cat_a.id,
                    name=f"Alpha Dish {i}",
                    description=None if i < 2 else "House specialty",
                    price=Decimal("12.00") if i < 9 else Decimal("35.00"),
                    currency="USD" if i < 9 else "EUR",
                    dietary_label=(
                        DietaryLabel.VEGETARIAN if i % 2 == 0 else DietaryLabel.NON_VEGETARIAN
                    ),
                    is_available=(i < 8),
                    display_order=i,
                )
            )

        # 50 items in Restaurant B (INR)
        for i in range(50):
            db.add(
                MenuItem(
                    restaurant_id=rest_b.id,
                    menu_id=menu_b.id,
                    category_id=cat_b.id,
                    name=f"Beta Dish {i}",
                    description="Spiced",
                    price=Decimal("250.00"),
                    currency="INR",
                    dietary_label=DietaryLabel.VEGETARIAN,
                    is_available=True,
                    display_order=i,
                )
            )

        await db.commit()
        return owner_a, owner_b, rest_a, rest_b, menu_a, cat_a


@pytest.mark.asyncio
async def test_analytics_aggregations_multi_currency_and_isolation(analytics_env):
    session_factory, _ = analytics_env
    owner_a, owner_b, rest_a, rest_b, menu_a, cat_a = await _seed_two_tenants(
        session_factory
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        login_res = await client.post(
            "/api/v1/auth/login",
            json={"email": "owner_a@dineflow.ai", "password": "Pass1234!"},
        )
        assert login_res.status_code == 200

        # 1. Overview for Restaurant A (cold cache -> cache_hit False)
        ov1 = await client.get(f"/api/v1/restaurants/{rest_a.id}/analytics/overview")
        assert ov1.status_code == 200
        d1 = ov1.json()
        assert d1["total_menus"] == 1
        assert d1["published_menus"] == 1
        assert d1["total_categories"] == 1
        assert d1["total_items"] == 10
        assert d1["available_items"] == 8
        assert d1["unavailable_items"] == 2
        assert d1["items_without_description"] == 2
        assert d1["meta"]["cache_hit"] is False
        # Currencies are separated (USD and EUR) and never include Restaurant B's INR
        currencies = {s["currency"]: s for s in d1["price_summaries"]}
        assert set(currencies.keys()) == {"USD", "EUR"}
        assert currencies["USD"]["item_count"] == 9
        assert currencies["EUR"]["item_count"] == 1

        # 2. Second call hits Redis cache
        ov2 = await client.get(f"/api/v1/restaurants/{rest_a.id}/analytics/overview")
        assert ov2.status_code == 200
        assert ov2.json()["meta"]["cache_hit"] is True

        # 3. Cross-tenant isolation: Owner A cannot access Restaurant B analytics
        forbidden = await client.get(
            f"/api/v1/restaurants/{rest_b.id}/analytics/overview"
        )
        assert forbidden.status_code in (403, 404)

        # 4. Price distribution endpoint
        pd = await client.get(
            f"/api/v1/restaurants/{rest_a.id}/analytics/price-distribution"
        )
        assert pd.status_code == 200
        assert len(pd.json()["buckets"]) >= 2

        # 5. Cache invalidation after menu item mutation
        create_res = await client.post(
            f"/api/v1/restaurants/{rest_a.id}/menus/{menu_a.id}/items",
            json={
                "category_id": str(cat_a.id),
                "name": "New Tiramisu",
                "description": "Classic",
                "price": "14.00",
                "currency": "USD",
                "dietary_label": "vegetarian",
                "is_available": True,
            },
        )
        assert create_res.status_code == 201

        ov3 = await client.get(f"/api/v1/restaurants/{rest_a.id}/analytics/overview")
        assert ov3.status_code == 200
        assert ov3.json()["meta"]["cache_hit"] is False
        assert ov3.json()["total_items"] == 11


@pytest.mark.asyncio
async def test_analytics_cache_graceful_fallback_on_redis_failure(analytics_env):
    session_factory, _ = analytics_env
    owner_a, _, rest_a, _, _, _ = await _seed_two_tenants(session_factory)

    class BrokenRedis:
        async def get(self, key: str):
            raise RedisError("Redis connection refused")

        async def setex(self, key: str, ttl: int, value: str):
            raise RedisError("Redis connection refused")

    cache = AnalyticsCache()
    async with session_factory() as db:
        service = AnalyticsService(db=db, redis_client=BrokenRedis(), cache=cache)
        ov = await service.get_overview(rest_a.id, owner_a.id)
        assert ov.total_items == 10
        assert ov.meta.cache_hit is False
        assert cache.metrics.failures >= 1
