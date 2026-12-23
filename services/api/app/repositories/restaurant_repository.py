import uuid
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.menu import Menu, MenuCategory, MenuItem
from app.models.restaurant import MembershipRole, Restaurant, RestaurantMembership


class RestaurantRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def slug_exists(self, slug: str) -> bool:
        stmt = select(Restaurant.id).where(Restaurant.slug == slug)
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none() is not None

    async def create_with_owner(
        self,
        owner_user_id: uuid.UUID,
        *,
        name: str,
        slug: str,
        description: str | None,
        cuisine_type: str | None,
        email: str | None,
        phone: str | None,
        address_line1: str | None,
        city: str | None,
        state: str | None,
        postal_code: str | None,
        country: str | None,
        currency: str,
        timezone: str,
    ) -> Restaurant:
        restaurant = Restaurant(
            name=name.strip(),
            slug=slug,
            description=description,
            cuisine_type=cuisine_type,
            email=email,
            phone=phone,
            address_line1=address_line1,
            city=city,
            state=state,
            postal_code=postal_code,
            country=country,
            currency=currency.upper(),
            timezone=timezone,
        )
        self.db.add(restaurant)
        await self.db.flush()

        membership = RestaurantMembership(
            user_id=owner_user_id,
            restaurant_id=restaurant.id,
            role=MembershipRole.OWNER,
            is_active=True,
        )
        self.db.add(membership)
        await self.db.flush()
        return restaurant

    async def list_for_user(
        self,
        user_id: uuid.UUID,
        *,
        offset: int = 0,
        limit: int = 25,
    ) -> tuple[list[tuple[Restaurant, MembershipRole]], int]:
        base_stmt = (
            select(Restaurant, RestaurantMembership.role)
            .join(
                RestaurantMembership,
                RestaurantMembership.restaurant_id == Restaurant.id,
            )
            .where(
                RestaurantMembership.user_id == user_id,
                RestaurantMembership.is_active.is_(True),
                Restaurant.is_active.is_(True),
            )
        )
        count_stmt = select(func.count()).select_from(base_stmt.subquery())
        total = int((await self.db.execute(count_stmt)).scalar_one())

        rows = (
            await self.db.execute(
                base_stmt.order_by(Restaurant.created_at.desc())
                .offset(offset)
                .limit(limit)
            )
        ).all()
        return [(row[0], row[1]) for row in rows], total

    async def get_by_id(self, restaurant_id: uuid.UUID) -> Restaurant | None:
        stmt = select(Restaurant).where(
            Restaurant.id == restaurant_id,
            Restaurant.is_active.is_(True),
        )
        result = await self.db.execute(stmt)
        return result.scalar_one_or_none()

    async def get_overview_counts(
        self, restaurant_id: uuid.UUID
    ) -> tuple[int, int, int, int, list[MenuItem]]:
        menus_count = int(
            (
                await self.db.execute(
                    select(func.count(Menu.id)).where(
                        Menu.restaurant_id == restaurant_id,
                        Menu.is_active.is_(True),
                    )
                )
            ).scalar_one()
        )
        categories_count = int(
            (
                await self.db.execute(
                    select(func.count(MenuCategory.id)).where(
                        MenuCategory.restaurant_id == restaurant_id
                    )
                )
            ).scalar_one()
        )
        items_count = int(
            (
                await self.db.execute(
                    select(func.count(MenuItem.id)).where(
                        MenuItem.restaurant_id == restaurant_id
                    )
                )
            ).scalar_one()
        )
        available_count = int(
            (
                await self.db.execute(
                    select(func.count(MenuItem.id)).where(
                        MenuItem.restaurant_id == restaurant_id,
                        MenuItem.is_available.is_(True),
                    )
                )
            ).scalar_one()
        )
        recent_items = list(
            (
                await self.db.execute(
                    select(MenuItem)
                    .where(MenuItem.restaurant_id == restaurant_id)
                    .order_by(MenuItem.updated_at.desc())
                    .limit(5)
                )
            )
            .scalars()
            .all()
        )
        return menus_count, categories_count, items_count, available_count, recent_items
