"""Post-commit Redis analytics cache invalidation helpers."""

from __future__ import annotations

from uuid import UUID

import redis.asyncio as aioredis

from app.cache.analytics_cache import get_analytics_cache
from app.core.config import get_settings
from app.database.session import init_redis


async def invalidate_restaurant_analytics(
    restaurant_id: UUID,
    sections: list[str] | None = None,
    redis_client: aioredis.Redis | None = None,
) -> int:
    """Invalidate cached analytics for a restaurant after DB commit."""
    settings = get_settings()
    if not settings.analytics_cache_enabled:
        return 0
    client = redis_client if redis_client is not None else await init_redis()
    return await get_analytics_cache().invalidate_restaurant(
        client, restaurant_id, sections=sections
    )
