import logging
import uuid
from typing import Any
from arq.connections import RedisSettings, create_pool
from app.ai.providers.groq_provider import GroqProvider
from app.core.config import get_settings
from app.core.logging import configure_logging
from app.database.session import AsyncSessionLocal
from app.repositories.audit_repository import AuditRepository
from app.repositories.extraction_repository import ExtractionRepository
from app.repositories.menu_repository import MenuRepository
from app.repositories.restaurant_repository import RestaurantRepository
from app.services.extraction_job_service import ExtractionJobService
from app.storage.local import LocalStorageProvider

settings = get_settings()
logger = logging.getLogger("dineflow.worker")


async def enqueue_extraction_job(job_id: uuid.UUID) -> None:
    pool = await create_pool(RedisSettings.from_dsn(settings.redis_url))
    try:
        await pool.enqueue_job("process_menu_extraction_job", str(job_id))
    finally:
        await pool.aclose()


async def process_menu_extraction_job(_: dict[str, Any], job_id_str: str) -> None:
    configure_logging(settings.log_level)
    job_id = uuid.UUID(job_id_str)
    storage = LocalStorageProvider(settings.menu_storage_root)
    provider = GroqProvider(settings)

    async with AsyncSessionLocal() as db:
        service = ExtractionJobService(
            db=db,
            settings=settings,
            storage=storage,
            extraction_repo=ExtractionRepository(db),
            restaurant_repo=RestaurantRepository(db),
            menu_repo=MenuRepository(db),
            audit_repo=AuditRepository(db),
        )
        await service.process_job(job_id, provider)


class WorkerSettings:
    functions = [process_menu_extraction_job]
    redis_settings = RedisSettings.from_dsn(settings.redis_url)
    max_jobs = settings.menu_extraction_worker_concurrency
    job_timeout = max(120, settings.groq_timeout_seconds * 4)
