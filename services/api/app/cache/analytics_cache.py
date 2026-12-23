"""Tenant-scoped Redis cache for restaurant analytics with stampede protection."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from datetime import date, datetime
from decimal import Decimal
from enum import Enum
import hashlib
import json
import logging
from typing import Any, Awaitable, Callable, TypeVar
from uuid import UUID

import redis.asyncio as aioredis
from redis.exceptions import RedisError

from app.core.config import get_settings

logger = logging.getLogger(__name__)

T = TypeVar("T")

CACHE_NAMESPACE = "dineflow:analytics:v1"


def _json_default(value: Any) -> Any:
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, UUID):
        return str(value)
    if isinstance(value, Enum):
        return value.value
    raise TypeError(f"Object of type {type(value).__name__} is not JSON serializable")


@dataclass
class CacheMetricsSnapshot:
    hits: int = 0
    misses: int = 0
    writes: int = 0
    invalidations: int = 0
    failures: int = 0
    bypassed: int = 0

    def to_dict(self) -> dict[str, int | float]:
        total = self.hits + self.misses
        hit_rate = round((self.hits / total) * 100, 2) if total > 0 else 0.0
        return {
            "hits": self.hits,
            "misses": self.misses,
            "writes": self.writes,
            "invalidations": self.invalidations,
            "failures": self.failures,
            "bypassed": self.bypassed,
            "hit_rate_percent": hit_rate,
        }


class AnalyticsCache:
    """Tenant-scoped Redis cache with graceful fallback to PostgreSQL."""

    def __init__(self) -> None:
        self._metrics = CacheMetricsSnapshot()
        self._in_process_locks: dict[str, asyncio.Lock] = {}

    @property
    def metrics(self) -> CacheMetricsSnapshot:
        return self._metrics

    def reset_metrics(self) -> None:
        self._metrics = CacheMetricsSnapshot()

    @staticmethod
    def build_key(
        restaurant_id: UUID | str,
        section: str,
        params: dict[str, Any] | None = None,
    ) -> str:
        rid = str(restaurant_id)
        if not params:
            return f"{CACHE_NAMESPACE}:restaurant:{rid}:{section}"
        normalized = {
            k: (v.isoformat() if isinstance(v, (datetime, date)) else str(v))
            for k, v in sorted(params.items())
            if v is not None
        }
        if not normalized:
            return f"{CACHE_NAMESPACE}:restaurant:{rid}:{section}"
        digest = hashlib.sha256(
            json.dumps(normalized, sort_keys=True).encode("utf-8")
        ).hexdigest()[:12]
        return f"{CACHE_NAMESPACE}:restaurant:{rid}:{section}:{digest}"

    @staticmethod
    def restaurant_prefix(restaurant_id: UUID | str) -> str:
        return f"{CACHE_NAMESPACE}:restaurant:{str(restaurant_id)}:"

    def _get_local_lock(self, key: str) -> asyncio.Lock:
        lock = self._in_process_locks.get(key)
        if lock is None:
            lock = asyncio.Lock()
            self._in_process_locks[key] = lock
        return lock

    async def get_or_set(
        self,
        redis_client: aioredis.Redis | None,
        restaurant_id: UUID | str,
        section: str,
        ttl_seconds: int,
        loader: Callable[[], Awaitable[dict[str, Any]]],
        params: dict[str, Any] | None = None,
        bypass_cache: bool = False,
    ) -> tuple[dict[str, Any], bool]:
        """Return (payload, cache_hit). Falls back to loader if Redis fails."""
        settings = get_settings()
        if bypass_cache or not settings.analytics_cache_enabled or redis_client is None:
            self._metrics.bypassed += 1
            data = await loader()
            return data, False

        key = self.build_key(restaurant_id, section, params)
        try:
            cached = await redis_client.get(key)
            if cached is not None:
                self._metrics.hits += 1
                return json.loads(cached), True
        except (RedisError, OSError, json.JSONDecodeError) as exc:
            self._metrics.failures += 1
            logger.warning("Analytics cache read failed for key=%s: %s", key, exc)
            data = await loader()
            return data, False

        # Stampede protection: serialize concurrent misses on the same key in-process
        local_lock = self._get_local_lock(key)
        async with local_lock:
            # Double-check after acquiring lock
            try:
                cached = await redis_client.get(key)
                if cached is not None:
                    self._metrics.hits += 1
                    return json.loads(cached), True
            except (RedisError, OSError, json.JSONDecodeError) as exc:
                self._metrics.failures += 1
                logger.warning("Analytics cache re-read failed for key=%s: %s", key, exc)
                data = await loader()
                return data, False

            self._metrics.misses += 1
            data = await loader()

            try:
                serialized = json.dumps(data, default=_json_default)
                await redis_client.setex(key, max(1, ttl_seconds), serialized)
                self._metrics.writes += 1
            except (RedisError, OSError, TypeError) as exc:
                self._metrics.failures += 1
                logger.warning("Analytics cache write failed for key=%s: %s", key, exc)

            return data, False

    async def invalidate_restaurant(
        self,
        redis_client: aioredis.Redis | None,
        restaurant_id: UUID | str,
        sections: list[str] | None = None,
    ) -> int:
        """Delete cached analytics keys for a single restaurant. Never affects other tenants."""
        settings = get_settings()
        if not settings.analytics_cache_enabled or redis_client is None:
            return 0

        prefix = self.restaurant_prefix(restaurant_id)
        patterns = (
            [f"{prefix}{section}*" for section in sections]
            if sections
            else [f"{prefix}*"]
        )
        deleted = 0
        try:
            for pattern in patterns:
                keys: list[str] = []
                async for key in redis_client.scan_iter(match=pattern, count=100):
                    keys.append(key)
                if keys:
                    deleted += int(await redis_client.delete(*keys))
            if deleted > 0:
                self._metrics.invalidations += deleted
        except (RedisError, OSError) as exc:
            self._metrics.failures += 1
            logger.warning(
                "Analytics cache invalidation failed for restaurant=%s: %s",
                restaurant_id,
                exc,
            )
        return deleted


_analytics_cache = AnalyticsCache()


def get_analytics_cache() -> AnalyticsCache:
    return _analytics_cache
