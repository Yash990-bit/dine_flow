import uuid
from app.core.config import Settings
from app.core.security import generate_session_token, hash_session_token
from app.repositories.session_repository import SessionRepository


class SessionService:
    def __init__(self, session_repo: SessionRepository, settings: Settings) -> None:
        self.session_repo = session_repo
        self.settings = settings

    async def issue_session(self, user_id: uuid.UUID) -> str:
        raw_token = generate_session_token()
        token_hash = hash_session_token(raw_token, self.settings.session_secret)
        await self.session_repo.create_session(
            token_hash=token_hash,
            user_id=user_id,
            ttl_seconds=self.settings.session_ttl_seconds,
        )
        return raw_token

    async def resolve_user_id(self, raw_token: str) -> uuid.UUID | None:
        token_hash = hash_session_token(raw_token, self.settings.session_secret)
        return await self.session_repo.get_session_user_id(token_hash)

    async def revoke_session(self, raw_token: str) -> None:
        token_hash = hash_session_token(raw_token, self.settings.session_secret)
        await self.session_repo.delete_session(token_hash)
