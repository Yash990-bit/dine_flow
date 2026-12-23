"""Phase 9 Red-Team Adversarial Security Test Suite."""

from __future__ import annotations

from decimal import Decimal
import logging
import uuid

import fakeredis.aioredis
from httpx import ASGITransport, AsyncClient
import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.auth.scoped_token import (
    issue_approval_grant_token,
    issue_scoped_context_token,
    verify_approval_grant_token,
    verify_scoped_context_token,
)
from app.core.config import get_settings
from app.core.exceptions import UnauthorizedError
from app.core.logging import JsonFormatter
from app.core.security import hash_password
from app.database import session as db_session_mod
from app.database.base import Base
from app.database.session import get_db, get_redis
from app.main import app
from app.middleware.rate_limit import reset_rate_limit_fallback
from app.models.menu import DietaryLabel, Menu, MenuCategory, MenuItem, MenuStatus
from app.models.restaurant import MembershipRole, Restaurant, RestaurantMembership
from app.models.user import User


@pytest.fixture()
async def red_team_env():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", future=True)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(
        bind=engine, class_=AsyncSession, expire_on_commit=False
    )
    fake_redis = fakeredis.aioredis.FakeRedis(decode_responses=True)
    db_session_mod._redis_client = fake_redis
    reset_rate_limit_fallback()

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


async def _seed_red_team_tenants(session_factory):
    async with session_factory() as db:
        owner_a = User(
            email="rt_owner_a@dineflow.ai",
            password_hash=hash_password("StrongPass1!"),
            full_name="RT Owner A",
        )
        staff_a = User(
            email="rt_staff_a@dineflow.ai",
            password_hash=hash_password("StrongPass1!"),
            full_name="RT Staff A",
        )
        owner_b = User(
            email="rt_owner_b@dineflow.ai",
            password_hash=hash_password("StrongPass1!"),
            full_name="RT Owner B",
        )
        db.add_all([owner_a, staff_a, owner_b])
        await db.flush()

        rest_a = Restaurant(name="RT Bistro A", slug="rt-bistro-a", currency="USD")
        rest_b = Restaurant(name="RT Bistro B", slug="rt-bistro-b", currency="USD")
        db.add_all([rest_a, rest_b])
        await db.flush()

        db.add_all(
            [
                RestaurantMembership(
                    user_id=owner_a.id, restaurant_id=rest_a.id, role=MembershipRole.OWNER
                ),
                RestaurantMembership(
                    user_id=staff_a.id, restaurant_id=rest_a.id, role=MembershipRole.STAFF
                ),
                RestaurantMembership(
                    user_id=owner_b.id, restaurant_id=rest_b.id, role=MembershipRole.OWNER
                ),
            ]
        )

        menu_b = Menu(
            restaurant_id=rest_b.id,
            name="Secret B Menu",
            currency="USD",
            status=MenuStatus.PUBLISHED,
        )
        db.add(menu_b)
        await db.flush()

        cat_b = MenuCategory(
            restaurant_id=rest_b.id, menu_id=menu_b.id, name="Secret Cat", display_order=0
        )
        db.add(cat_b)
        await db.flush()

        db.add(
            MenuItem(
                restaurant_id=rest_b.id,
                menu_id=menu_b.id,
                category_id=cat_b.id,
                name="Secret Dish",
                price=Decimal("19.99"),
                currency="USD",
                dietary_label=DietaryLabel.VEGETARIAN,
                is_available=True,
                display_order=0,
            )
        )
        await db.commit()
        return owner_a, staff_a, owner_b, rest_a, rest_b, menu_b


@pytest.mark.asyncio
async def test_rt_auth_session_rotation_headers_and_logout_reuse(red_team_env):
    await _seed_red_team_tenants(red_team_env[0])
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        r1 = await client.post(
            "/api/v1/auth/login",
            json={"email": "rt_owner_a@dineflow.ai", "password": "StrongPass1!"},
        )
        assert r1.status_code == 200
        assert r1.headers.get("x-content-type-options") == "nosniff"
        assert r1.headers.get("x-frame-options") == "DENY"
        assert r1.headers.get("cache-control") == "no-store"
        old_cookie = r1.cookies.get("dineflow_session")
        assert old_cookie

        # Re-login rotates session and revokes old token
        r2 = await client.post(
            "/api/v1/auth/login",
            json={"email": "rt_owner_a@dineflow.ai", "password": "StrongPass1!"},
            cookies={"dineflow_session": old_cookie},
        )
        assert r2.status_code == 200
        new_cookie = r2.cookies.get("dineflow_session")
        assert new_cookie and new_cookie != old_cookie

        # Old token is rejected
        reuse_old = await client.get(
            "/api/v1/auth/me", cookies={"dineflow_session": old_cookie}
        )
        assert reuse_old.status_code == 401


@pytest.mark.asyncio
async def test_rt_idor_privilege_escalation_and_sqli(red_team_env):
    _, _, _, rest_a, rest_b, menu_b = await _seed_red_team_tenants(red_team_env[0])
    transport = ASGITransport(app=app)

    # Staff A tries privileged actions & IDOR on Restaurant B
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        login = await client.post(
            "/api/v1/auth/login",
            json={"email": "rt_staff_a@dineflow.ai", "password": "StrongPass1!"},
        )
        assert login.status_code == 200

        # Privilege escalation: STAFF cannot create menus
        esc = await client.post(
            f"/api/v1/restaurants/{rest_a.id}/menus",
            json={"name": "Rogue Menu", "currency": "USD"},
        )
        assert esc.status_code == 403

        # IDOR across Restaurant B
        idor_menu = await client.get(
            f"/api/v1/restaurants/{rest_b.id}/menus/{menu_b.id}"
        )
        assert idor_menu.status_code in (403, 404)

        idor_analytics = await client.get(
            f"/api/v1/restaurants/{rest_b.id}/analytics/overview"
        )
        assert idor_analytics.status_code in (403, 404)

        # SQL injection in menu search on authorized Restaurant A
        sqli = await client.get(
            f"/api/v1/restaurants/{rest_a.id}/menus",
            params={"search": "' OR '1'='1'; DROP TABLE users; --"},
        )
        assert sqli.status_code == 200


@pytest.mark.asyncio
async def test_rt_oversized_payload_upload_abuse_and_rate_limit(red_team_env, monkeypatch):
    _, _, _, rest_a, _, _ = await _seed_red_team_tenants(red_team_env[0])
    transport = ASGITransport(app=app)

    async with AsyncClient(transport=transport, base_url="http://test") as client:
        await client.post(
            "/api/v1/auth/login",
            json={"email": "rt_owner_a@dineflow.ai", "password": "StrongPass1!"},
        )

        # Oversized Content-Length rejected with 413
        oversized = await client.post(
            f"/api/v1/restaurants/{rest_a.id}/menus",
            headers={"content-length": str(30 * 1024 * 1024)},
            content=b"{}",
        )
        assert oversized.status_code == 413

        # Polyglot HTML disguised as PNG
        polyglot = await client.post(
            f"/api/v1/restaurants/{rest_a.id}/menu-extractions",
            files={"files": ("../../evil.png", b"<html><script>alert(1)</script></html>", "image/png")},
        )
        assert polyglot.status_code in (400, 415, 422)

    # Rate limiter test with app_env temporarily set to development
    settings = get_settings()
    monkeypatch.setattr(settings, "app_env", "development")
    async with AsyncClient(transport=transport, base_url="http://test") as rl_client:
        statuses = []
        for _ in range(22):
            resp = await rl_client.post(
                "/api/v1/auth/login",
                json={"email": "rt_owner_a@dineflow.ai", "password": "WrongPassword!"},
            )
            statuses.append(resp.status_code)
        assert 429 in statuses


def test_rt_scoped_token_tampering_and_log_redaction():
    settings = get_settings()
    tok = issue_scoped_context_token(
        settings,
        user_id=uuid.uuid4(),
        restaurant_id=uuid.uuid4(),
        role=MembershipRole.OWNER,
        conversation_id=str(uuid.uuid4()),
        execution_id=str(uuid.uuid4()),
        request_id="req-1",
    )
    # Tamper signature
    tampered = tok[:-4] + "AAAA"
    with pytest.raises(UnauthorizedError):
        verify_scoped_context_token(settings, tampered)

    uid = uuid.uuid4()
    rid = uuid.uuid4()
    grant = issue_approval_grant_token(
        settings,
        user_id=uid,
        restaurant_id=rid,
        operation="update_menu_item",
        target_entity_id=str(uuid.uuid4()),
        canonical_payload_hash="abc123",
    )
    claims = verify_approval_grant_token(
        grant,
        settings,
        expected_user_id=uid,
        expected_restaurant_id=rid,
        expected_operation="update_menu_item",
    )
    assert claims.canonical_payload_hash == "abc123"

    # Log redaction
    formatter = JsonFormatter()
    rec = logging.LogRecord(
        name="test",
        level=logging.INFO,
        pathname=__file__,
        lineno=1,
        msg="key=gsk_supersecret12345 auth=Bearer eyJabc.def.ghi cookie=dineflow_session=tok123",
        args=(),
        exc_info=None,
    )
    formatted = formatter.format(rec)
    assert "gsk_supersecret12345" not in formatted
    assert "eyJabc.def.ghi" not in formatted
    assert "tok123" not in formatted
    assert "[REDACTED_GROQ_KEY]" in formatted
