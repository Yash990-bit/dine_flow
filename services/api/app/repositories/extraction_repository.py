import uuid
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models.extraction import (
    MenuExtractionJob,
    MenuImage,
)


class ExtractionRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def get_job(
        self,
        restaurant_id: uuid.UUID,
        job_id: uuid.UUID,
    ) -> MenuExtractionJob | None:
        stmt = (
            select(MenuExtractionJob)
            .options(
                selectinload(MenuExtractionJob.images),
                selectinload(MenuExtractionJob.result),
            )
            .where(
                MenuExtractionJob.id == job_id,
                MenuExtractionJob.restaurant_id == restaurant_id,
            )
            .execution_options(populate_existing=True)
        )
        return (await self.db.execute(stmt)).scalar_one_or_none()

    async def get_job_by_id(self, job_id: uuid.UUID) -> MenuExtractionJob | None:
        stmt = (
            select(MenuExtractionJob)
            .options(
                selectinload(MenuExtractionJob.images),
                selectinload(MenuExtractionJob.result),
            )
            .where(MenuExtractionJob.id == job_id)
        )
        return (await self.db.execute(stmt)).scalar_one_or_none()

    async def list_jobs(
        self,
        restaurant_id: uuid.UUID,
        *,
        offset: int = 0,
        limit: int = 25,
    ) -> tuple[list[MenuExtractionJob], int]:
        base = select(MenuExtractionJob).where(
            MenuExtractionJob.restaurant_id == restaurant_id
        )
        total = int(
            (await self.db.execute(select(func.count()).select_from(base.subquery()))).scalar_one()
        )
        rows = list(
            (
                await self.db.execute(
                    base.options(
                        selectinload(MenuExtractionJob.images),
                        selectinload(MenuExtractionJob.result),
                    )
                    .order_by(MenuExtractionJob.created_at.desc())
                    .offset(offset)
                    .limit(limit)
                )
            )
            .scalars()
            .all()
        )
        return rows, total

    async def get_image(
        self,
        restaurant_id: uuid.UUID,
        job_id: uuid.UUID,
        file_id: uuid.UUID,
    ) -> MenuImage | None:
        stmt = select(MenuImage).where(
            MenuImage.id == file_id,
            MenuImage.extraction_job_id == job_id,
            MenuImage.restaurant_id == restaurant_id,
        )
        return (await self.db.execute(stmt)).scalar_one_or_none()
