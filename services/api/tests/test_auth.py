import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_register_login_me_logout_flow(client: AsyncClient) -> None:
    # 1. Register
    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "owner@dineflow.ai",
            "full_name": "Aarav Mehta",
            "password": "StrongPassword123!",
        },
    )
    assert reg.status_code == 201
    user_data = reg.json()
    assert user_data["email"] == "owner@dineflow.ai"
    assert "password_hash" not in user_data
    assert "dineflow_session" in reg.cookies

    # 2. Me (authenticated)
    me = await client.get("/api/v1/auth/me")
    assert me.status_code == 200
    assert me.json()["user"]["email"] == "owner@dineflow.ai"
    assert me.json()["memberships"] == []

    # 3. Logout revokes session
    logout = await client.post("/api/v1/auth/logout")
    assert logout.status_code == 204

    # 4. Me after logout -> 401
    me_after = await client.get("/api/v1/auth/me")
    assert me_after.status_code == 401
    assert me_after.json()["error"]["code"] == "UNAUTHORIZED"

    # 5. Login with valid credentials
    login = await client.post(
        "/api/v1/auth/login",
        json={"email": "owner@dineflow.ai", "password": "StrongPassword123!"},
    )
    assert login.status_code == 200
    assert "dineflow_session" in login.cookies


@pytest.mark.asyncio
async def test_duplicate_email_returns_conflict(client: AsyncClient) -> None:
    payload = {
        "email": "dup@dineflow.ai",
        "full_name": "First User",
        "password": "StrongPassword123!",
    }
    first = await client.post("/api/v1/auth/register", json=payload)
    assert first.status_code == 201

    second = await client.post("/api/v1/auth/register", json=payload)
    assert second.status_code == 409
    assert second.json()["error"]["code"] == "CONFLICT"


@pytest.mark.asyncio
async def test_invalid_login_returns_401(client: AsyncClient) -> None:
    await client.post(
        "/api/v1/auth/register",
        json={
            "email": "valid@dineflow.ai",
            "full_name": "Valid User",
            "password": "StrongPassword123!",
        },
    )
    bad = await client.post(
        "/api/v1/auth/login",
        json={"email": "valid@dineflow.ai", "password": "WrongPassword!"},
    )
    assert bad.status_code == 401
    assert bad.json()["error"]["code"] == "UNAUTHORIZED"
