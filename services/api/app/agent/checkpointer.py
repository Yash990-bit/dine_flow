from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from langgraph.checkpoint.memory import MemorySaver
from langgraph.checkpoint.postgres.aio import AsyncPostgresSaver
from app.core.config import Settings
from app.core.exceptions import AppException

# Shared in-memory checkpointer for offline/test multi-turn & interrupt/resume flows
_OFFLINE_MEMORY_SAVER = MemorySaver()


def normalize_postgres_dsn(database_url: str) -> str:
    dsn = database_url.replace("postgresql+asyncpg://", "postgresql://", 1)
    # asyncpg uses ?ssl=require while psycopg (LangGraph) requires ?sslmode=require
    return dsn.replace("?ssl=", "?sslmode=").replace("&ssl=", "&sslmode=")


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
        cm = AsyncPostgresSaver.from_conn_string(dsn)
        try:
            saver = await cm.__aenter__()
            await saver.setup()
        except Exception as exc:
            await cm.__aexit__(type(exc), exc, exc.__traceback__)
            raise AppException(
                "CHECKPOINTER_UNAVAILABLE",
                "Durable PostgreSQL checkpointer is unavailable.",
                503,
            ) from exc

        try:
            yield saver
        finally:
            await cm.__aexit__(None, None, None)
        return

    yield _OFFLINE_MEMORY_SAVER
