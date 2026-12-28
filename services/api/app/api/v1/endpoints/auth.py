import redis.asyncio as aioredis
from fastapi import APIRouter, Depends, Request, Response, status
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


def _cookie_samesite(settings: Settings) -> str:
    return "none" if settings.cookie_secure else "lax"


def _set_session_cookie(response: Response, token: str, settings: Settings) -> None:
    response.set_cookie(
        key=settings.session_cookie_name,
        value=token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=_cookie_samesite(settings),  # type: ignore[arg-type]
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
    request: Request,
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
    prior_cookie = request.cookies.get(settings.session_cookie_name)
    if prior_cookie:
        await auth_service.logout(prior_cookie)
    user, token = await auth_service.login(payload)
    _set_session_cookie(response, token, settings)
    return UserResponse.model_validate(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
    settings: Settings = Depends(get_settings),
) -> None:
    auth_service = AuthService(
        db=db,
        user_repo=UserRepository(db),
        audit_repo=AuditRepository(db),
        session_service=SessionService(SessionRepository(redis), settings),
    )
    session_cookie = request.cookies.get(settings.session_cookie_name)
    await auth_service.logout(session_cookie)
    response.delete_cookie(
        key=settings.session_cookie_name,
        path="/",
        secure=settings.cookie_secure,
        samesite=_cookie_samesite(settings),  # type: ignore[arg-type]
    )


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
