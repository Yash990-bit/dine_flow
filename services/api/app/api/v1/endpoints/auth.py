import redis.asyncio as aioredis
from fastapi import APIRouter, Cookie, Depends, Response, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.auth.dependencies import get_current_user
from app.core.config import Settings, get_settings
from app.database.session import get_db, get_redis
from app.models.user import User
from app.repositories.audit_repository import AuditRepository
from app.repositories.membership_repository import MembershipRepository
from app.repositories.session_repository import SessionRepository
from app.repositories.user_repository import UserRepository
from app.schemas.auth import AuthMeResponse, LoginRequest, RegisterRequest, UserResponse
from app.services.auth_service import AuthService
from app.services.session_service import SessionService
from app.services.user_service import UserService

router = APIRouter(prefix="/auth", tags=["auth"])


def _set_session_cookie(response: Response, token: str, settings: Settings) -> None:
    response.set_cookie(
        key=settings.session_cookie_name,
        value=token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        max_age=settings.session_ttl_seconds,
        path="/",
    )


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register(
    payload: RegisterRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
    settings: Settings = Depends(get_settings),
) -> UserResponse:
    auth_service = AuthService(
        db=db,
        user_repo=UserRepository(db),
        audit_repo=AuditRepository(db),
        session_service=SessionService(SessionRepository(redis), settings),
    )
    user, token = await auth_service.register(payload)
    _set_session_cookie(response, token, settings)
    return UserResponse.model_validate(user)


@router.post("/login", response_model=UserResponse)
async def login(
    payload: LoginRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
    settings: Settings = Depends(get_settings),
) -> UserResponse:
    auth_service = AuthService(
        db=db,
        user_repo=UserRepository(db),
        audit_repo=AuditRepository(db),
        session_service=SessionService(SessionRepository(redis), settings),
    )
    user, token = await auth_service.login(payload)
    _set_session_cookie(response, token, settings)
    return UserResponse.model_validate(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    response: Response,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
    settings: Settings = Depends(get_settings),
    session_cookie: str | None = Cookie(default=None, alias="dineflow_session"),
) -> None:
    auth_service = AuthService(
        db=db,
        user_repo=UserRepository(db),
        audit_repo=AuditRepository(db),
        session_service=SessionService(SessionRepository(redis), settings),
    )
    await auth_service.logout(session_cookie)
    response.delete_cookie(key=settings.session_cookie_name, path="/")


@router.get("/me", response_model=AuthMeResponse)
async def me(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> AuthMeResponse:
    user_service = UserService(
        user_repo=UserRepository(db),
        membership_repo=MembershipRepository(db),
    )
    return await user_service.get_profile_with_memberships(current_user.id)
