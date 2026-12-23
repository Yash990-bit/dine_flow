from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from langgraph.checkpoint.memory import MemorySaver
from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver
from app.core.config import Settings
from app.core.exceptions import AppException

# Shared in-memory checkpointer for offline/test multi-turn & interrupt/resume flows
_OFFLINE_MEMORY_SAVER = MemorySaver()


def normalize_postgres_dsn(database_url: str) -> str:
    return database_url.replace("postgresql+asyncpg://", "postgresql://", 1)


@asynccontextmanager
async def open_checkpointer(settings: Settings) -> AsyncIterator[object]:
    """Use durable PostgreSQL checkpointer when configured; never silently downgrade in postgres/production mode."""
    require_postgres = (
        settings.langgraph_checkpointer_backend == "postgres"
        or settings.app_env == "production"
    )
    if require_postgres:
        if not settings.database_url.startswith("postgresql"):
            raise AppException(
                "CHECKPOINTER_UNAVAILABLE",
                "Durable PostgreSQL checkpointer requires a PostgreSQL DATABASE_URL.",
                503,
            )
        dsn = normalize_postgres_dsn(settings.database_url)
        try:
            async with AsyncPostgresSaver.from_conn_string(dsn) as saver:
                await saver.setup()
                yield saver
            return
        except Exception as exc:
            raise AppException(
                "CHECKPOINTER_UNAVAILABLE",
                "Durable PostgreSQL checkpointer is unavailable.",
                503,
            ) from exc

    yield _OFFLINE_MEMORY_SAVER
