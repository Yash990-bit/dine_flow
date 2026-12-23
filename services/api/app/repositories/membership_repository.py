import uuid
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload
from app.models.restaurant import Restaurant, RestaurantMembership


class MembershipRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def get_user_memberships(self, user_id: uuid.UUID) -> list[RestaurantMembership]:
        stmt = (
            select(RestaurantMembership)
            .options(joinedload(RestaurantMembership.restaurant))
            .join(Restaurant, Restaurant.id == RestaurantMembership.restaurant_id)
            .where(
                RestaurantMembership.user_id == user_id,
                RestaurantMembership.is_active.is_(True),
                Restaurant.is_active.is_(True),
            )
        )
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def get_membership(
        self,
        user_id: uuid.UUID,
        restaurant_id: uuid.UUID,
    ) -> RestaurantMembership | None:
        stmt = select(RestaurantMembership).where(
            RestaurantMembership.user_id == user_id,
            RestaurantMembership.restaurant_id == restaurant_id,
            RestaurantMembership.is_active.is_(True),
        )
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()
