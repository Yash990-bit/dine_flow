"""Redis-backed rate limiting middleware with graceful in-memory fallback."""

from __future__ import annotations

from collections import defaultdict, deque
import time
from typing import Callable

from redis.exceptions import RedisError
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from app.core.config import get_settings
from app.database.session import init_redis


class InMemoryRateStore:
    """Thread/async-local sliding window fallback when Redis is unavailable."""

    def __init__(self) -> None:
        self._buckets: dict[str, deque[float]] = defaultdict(deque)

    def increment(self, key: str, window_seconds: int) -> tuple[int, int]:
        now = time.monotonic()
        cutoff = now - window_seconds
        q = self._buckets[key]
        while q and q[0] <= cutoff:
            q.popleft()
        q.append(now)
        retry_after = max(1, int(window_seconds - (now - q[0]))) if q else window_seconds
        return len(q), retry_after

    def clear(self) -> None:
        self._buckets.clear()


_fallback_store = InMemoryRateStore()


def reset_rate_limit_fallback() -> None:
    _fallback_store.clear()


def _resolve_rule(path: str, method: str) -> tuple[str, int, int] | None:
    """Return (bucket_name, max_requests, window_seconds) for rate-limited routes."""
    if method == "POST" and path in ("/api/v1/auth/login", "/api/v1/auth/register"):
        return ("auth_write", 20, 60)
    if method == "POST" and "/menu-extractions" in path:
        return ("extraction_upload", 15, 60)
    if method == "POST" and "/assistant/chat" in path:
        return ("assistant_chat", 30, 60)
    if method == "POST" and "/approvals/" in path and path.endswith("/decision"):
        return ("approval_decision", 20, 60)
    if method == "GET" and "/analytics/" in path:
        return ("analytics_read", 120, 60)
    return None


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Applies per-IP/per-route rate limits without failing open on normal traffic."""

    def __init__(
        self,
        app,
        *,
        enabled: bool = True,
        rule_resolver: Callable[[str, str], tuple[str, int, int] | None] = _resolve_rule,
    ) -> None:
        super().__init__(app)
        self.enabled = enabled
        self.rule_resolver = rule_resolver

    async def dispatch(self, request: Request, call_next) -> Response:
        settings = get_settings()
        if not self.enabled or settings.app_env.lower() == "test":
            return await call_next(request)

        # Allow explicit test opt-in via header or app.state.rate_limit_enabled
        rule = self.rule_resolver(request.url.path, request.method)
        if rule is None:
            return await call_next(request)

        bucket_name, limit, window = rule
        client_ip = request.client.host if request.client else "unknown"
        key = f"dineflow:ratelimit:{bucket_name}:{client_ip}"

        count: int
        retry_after = window
        try:
            redis = await init_redis()
            count = int(await redis.incr(key))
            if count == 1:
                await redis.expire(key, window)
            ttl = int(await redis.ttl(key))
            if ttl > 0:
                retry_after = ttl
        except (RedisError, OSError, RuntimeError):
            count, retry_after = _fallback_store.increment(key, window)

        if count > limit:
            return JSONResponse(
                status_code=429,
                headers={"Retry-After": str(retry_after)},
                content={
                    "error": {
                        "code": "RATE_LIMITED",
                        "message": "Too many requests. Please retry later.",
                    }
                },
            )
        return await call_next(request)
