import uuid
from collections.abc import Callable, Coroutine
from typing import Any
import redis.asyncio as aioredis
from fastapi import Cookie, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.config import Settings, get_settings
from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.database.session import get_db, get_redis
from app.models.restaurant import MembershipRole, RestaurantMembership
from app.models.user import User
from app.repositories.membership_repository import MembershipRepository
from app.repositories.session_repository import SessionRepository
from app.repositories.user_repository import UserRepository
from app.services.session_service import SessionService


async def get_current_user(
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
    settings: Settings = Depends(get_settings),
    session_cookie: str | None = Cookie(default=None, alias="dineflow_session"),
) -> User:
    if not session_cookie:
        raise UnauthorizedError("Authentication required.")

    session_service = SessionService(SessionRepository(redis), settings)
    user_id = await session_service.resolve_user_id(session_cookie)
    if user_id is None:
        raise UnauthorizedError("Session expired or invalid.")

    user = await UserRepository(db).get_by_id(user_id)
    if user is None or not user.is_active:
        raise UnauthorizedError("User account is inactive or missing.")

    return user


def require_restaurant_role(
    allowed_roles: set[MembershipRole],
) -> Callable[..., Coroutine[Any, Any, RestaurantMembership]]:
    async def _dependency(
        restaurant_id: uuid.UUID,
        current_user: User = Depends(get_current_user),
        db: AsyncSession = Depends(get_db),
    ) -> RestaurantMembership:
        membership = await MembershipRepository(db).get_membership(
            user_id=current_user.id,
            restaurant_id=restaurant_id,
        )
        if membership is None or membership.role not in allowed_roles:
            raise ForbiddenError("Insufficient permissions for this restaurant.")
        return membership

    return _dependency
