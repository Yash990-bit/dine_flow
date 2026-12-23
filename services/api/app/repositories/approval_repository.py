import uuid
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.approval import ApprovalRequest, ApprovalStatus


class ApprovalRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def get_by_id(
        self,
        restaurant_id: uuid.UUID,
        approval_id: uuid.UUID,
    ) -> ApprovalRequest | None:
        stmt = (
            select(ApprovalRequest)
            .where(
                ApprovalRequest.id == approval_id,
                ApprovalRequest.restaurant_id == restaurant_id,
            )
            .execution_options(populate_existing=True)
        )
        return (await self.db.execute(stmt)).scalar_one_or_none()

    async def list_for_restaurant(
        self,
        restaurant_id: uuid.UUID,
        *,
        status: ApprovalStatus | None = None,
        offset: int = 0,
        limit: int = 25,
    ) -> tuple[list[ApprovalRequest], int]:
        base = select(ApprovalRequest).where(
            ApprovalRequest.restaurant_id == restaurant_id
        )
        if status is not None:
            base = base.where(ApprovalRequest.status == status)

        total = int(
            (await self.db.execute(select(func.count()).select_from(base.subquery()))).scalar_one()
        )
        rows = list(
            (
                await self.db.execute(
                    base.order_by(ApprovalRequest.created_at.desc())
                    .offset(offset)
                    .limit(limit)
                )
            )
            .scalars()
            .all()
        )
        return rows, total
