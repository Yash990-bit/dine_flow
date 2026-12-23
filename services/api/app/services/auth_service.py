from sqlalchemy.ext.asyncio import AsyncSession
from app.core.exceptions import ConflictError, UnauthorizedError
from app.core.security import hash_password, verify_password
from app.models.user import User
from app.repositories.audit_repository import AuditRepository
from app.repositories.user_repository import UserRepository
from app.schemas.auth import LoginRequest, RegisterRequest
from app.services.session_service import SessionService


class AuthService:
    def __init__(
        self,
        db: AsyncSession,
        user_repo: UserRepository,
        audit_repo: AuditRepository,
        session_service: SessionService,
    ) -> None:
        self.db = db
        self.user_repo = user_repo
        self.audit_repo = audit_repo
        self.session_service = session_service

    async def register(self, payload: RegisterRequest) -> tuple[User, str]:
        existing = await self.user_repo.get_by_email(payload.email)
        if existing is not None:
            raise ConflictError("An account with this email already exists.")

        password_hash = hash_password(payload.password)
        user = await self.user_repo.create(
            email=payload.email,
            full_name=payload.full_name,
            password_hash=password_hash,
        )
        await self.audit_repo.create_log(
            actor_user_id=user.id,
            action="auth.register",
            entity_type="user",
            entity_id=user.id,
        )
        await self.db.commit()
        await self.db.refresh(user)

        token = await self.session_service.issue_session(user.id)
        return user, token

    async def login(self, payload: LoginRequest) -> tuple[User, str]:
        user = await self.user_repo.get_by_email(payload.email)
        if user is None or not verify_password(payload.password, user.password_hash):
            raise UnauthorizedError("Invalid email or password.")
        if not user.is_active:
            raise UnauthorizedError("Account is inactive.")

        await self.audit_repo.create_log(
            actor_user_id=user.id,
            action="auth.login",
            entity_type="user",
            entity_id=user.id,
        )
        await self.db.commit()

        token = await self.session_service.issue_session(user.id)
        return user, token

    async def logout(self, raw_token: str | None) -> None:
        if raw_token:
            await self.session_service.revoke_session(raw_token)
