import json
import uuid
import redis.asyncio as aioredis


class SessionRepository:
    def __init__(self, redis: aioredis.Redis) -> None:
        self.redis = redis

    @staticmethod
    def _key(token_hash: str) -> str:
        return f"session:{token_hash}"

    async def create_session(
        self,
        token_hash: str,
        user_id: uuid.UUID,
        ttl_seconds: int,
    ) -> None:
        payload = json.dumps({"user_id": str(user_id)})
        await self.redis.set(self._key(token_hash), payload, ex=ttl_seconds)

    async def get_session_user_id(self, token_hash: str) -> uuid.UUID | None:
        raw = await self.redis.get(self._key(token_hash))
        if not raw:
            return None
        data = json.loads(raw)
        return uuid.UUID(data["user_id"])

    async def delete_session(self, token_hash: str) -> None:
        await self.redis.delete(self._key(token_hash))
