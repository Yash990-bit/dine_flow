import uuid
from sqlalchemy import asc, desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models.menu import (
    Menu,
    MenuCategory,
    MenuItem,
    MenuStatus,
    MenuVariant,
)


class MenuRepository:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    # ---------- Menus ----------
    async def get_menu(self, restaurant_id: uuid.UUID, menu_id: uuid.UUID) -> Menu | None:
        stmt = select(Menu).where(
            Menu.id == menu_id,
            Menu.restaurant_id == restaurant_id,
            Menu.is_active.is_(True),
        )
        return (await self.db.execute(stmt)).scalar_one_or_none()

    async def get_menu_by_name(self, restaurant_id: uuid.UUID, name: str) -> Menu | None:
        stmt = select(Menu).where(
            Menu.restaurant_id == restaurant_id,
            func.lower(Menu.name) == name.strip().lower(),
            Menu.is_active.is_(True),
        )
        return (await self.db.execute(stmt)).scalar_one_or_none()

    async def list_menus(
        self,
        restaurant_id: uuid.UUID,
        *,
        search: str | None = None,
        status: MenuStatus | None = None,
        sort_by: str = "updated_at",
        sort_dir: str = "desc",
        offset: int = 0,
        limit: int = 25,
    ) -> tuple[list[tuple[Menu, int]], int]:
        stmt = select(Menu).where(
            Menu.restaurant_id == restaurant_id,
            Menu.is_active.is_(True),
        )
        if search:
            stmt = stmt.where(Menu.name.ilike(f"%{search.strip()}%"))
        if status:
            stmt = stmt.where(Menu.status == status)

        total = int(
            (await self.db.execute(select(func.count()).select_from(stmt.subquery()))).scalar_one()
        )

        sort_col = Menu.name if sort_by == "name" else Menu.updated_at
        order_expr = asc(sort_col) if sort_dir == "asc" else desc(sort_col)
        menus = list(
            (await self.db.execute(stmt.order_by(order_expr).offset(offset).limit(limit)))
            .scalars()
            .all()
        )

        if not menus:
            return [], total

        menu_ids = [m.id for m in menus]
        counts_rows = (
            await self.db.execute(
                select(MenuItem.menu_id, func.count(MenuItem.id))
                .where(
                    MenuItem.restaurant_id == restaurant_id,
                    MenuItem.menu_id.in_(menu_ids),
                )
                .group_by(MenuItem.menu_id)
            )
        ).all()
        counts_map = {row[0]: int(row[1]) for row in counts_rows}
        return [(m, counts_map.get(m.id, 0)) for m in menus], total

    # ---------- Categories ----------
    async def get_category(
        self,
        restaurant_id: uuid.UUID,
        menu_id: uuid.UUID,
        category_id: uuid.UUID,
    ) -> MenuCategory | None:
        stmt = select(MenuCategory).where(
            MenuCategory.id == category_id,
            MenuCategory.menu_id == menu_id,
            MenuCategory.restaurant_id == restaurant_id,
        )
        return (await self.db.execute(stmt)).scalar_one_or_none()

    async def get_category_by_name(
        self,
        restaurant_id: uuid.UUID,
        menu_id: uuid.UUID,
        name: str,
    ) -> MenuCategory | None:
        stmt = select(MenuCategory).where(
            MenuCategory.restaurant_id == restaurant_id,
            MenuCategory.menu_id == menu_id,
            func.lower(MenuCategory.name) == name.strip().lower(),
        )
        return (await self.db.execute(stmt)).scalar_one_or_none()

    async def list_categories(
        self,
        restaurant_id: uuid.UUID,
        menu_id: uuid.UUID,
        *,
        search: str | None = None,
    ) -> list[MenuCategory]:
        stmt = select(MenuCategory).where(
            MenuCategory.restaurant_id == restaurant_id,
            MenuCategory.menu_id == menu_id,
        )
        if search:
            stmt = stmt.where(MenuCategory.name.ilike(f"%{search.strip()}%"))
        stmt = stmt.order_by(MenuCategory.display_order.asc(), MenuCategory.created_at.asc())
        return list((await self.db.execute(stmt)).scalars().all())

    # ---------- Items ----------
    async def get_item(
        self,
        restaurant_id: uuid.UUID,
        menu_id: uuid.UUID,
        item_id: uuid.UUID,
    ) -> MenuItem | None:
        stmt = (
            select(MenuItem)
            .options(selectinload(MenuItem.variants))
            .where(
                MenuItem.id == item_id,
                MenuItem.menu_id == menu_id,
                MenuItem.restaurant_id == restaurant_id,
            )
        )
        return (await self.db.execute(stmt)).scalar_one_or_none()

    async def get_item_by_name_in_category(
        self,
        restaurant_id: uuid.UUID,
        category_id: uuid.UUID,
        name: str,
    ) -> MenuItem | None:
        stmt = select(MenuItem).where(
            MenuItem.restaurant_id == restaurant_id,
            MenuItem.category_id == category_id,
            func.lower(MenuItem.name) == name.strip().lower(),
        )
        return (await self.db.execute(stmt)).scalar_one_or_none()

    async def list_items(
        self,
        restaurant_id: uuid.UUID,
        menu_id: uuid.UUID,
        *,
        search: str | None = None,
        category_id: uuid.UUID | None = None,
        is_available: bool | None = None,
        sort_by: str = "display_order",
        sort_dir: str = "asc",
        offset: int = 0,
        limit: int = 25,
    ) -> tuple[list[MenuItem], int]:
        stmt = select(MenuItem).where(
            MenuItem.restaurant_id == restaurant_id,
            MenuItem.menu_id == menu_id,
        )
        if search:
            stmt = stmt.where(MenuItem.name.ilike(f"%{search.strip()}%"))
        if category_id is not None:
            stmt = stmt.where(MenuItem.category_id == category_id)
        if is_available is not None:
            stmt = stmt.where(MenuItem.is_available.is_(is_available))

        total = int(
            (await self.db.execute(select(func.count()).select_from(stmt.subquery()))).scalar_one()
        )

        sort_map = {
            "name": MenuItem.name,
            "price": MenuItem.price,
            "updated_at": MenuItem.updated_at,
            "display_order": MenuItem.display_order,
        }
        sort_col = sort_map.get(sort_by, MenuItem.display_order)
        order_expr = desc(sort_col) if sort_dir == "desc" else asc(sort_col)

        items = list(
            (
                await self.db.execute(
                    stmt.options(selectinload(MenuItem.variants))
                    .execution_options(populate_existing=True)
                    .order_by(order_expr, MenuItem.created_at.asc())
                    .offset(offset)
                    .limit(limit)
                )
            )
            .scalars()
            .all()
        )
        return items, total

    # ---------- Variants ----------
    async def get_variant(
        self,
        restaurant_id: uuid.UUID,
        menu_item_id: uuid.UUID,
        variant_id: uuid.UUID,
    ) -> MenuVariant | None:
        stmt = select(MenuVariant).where(
            MenuVariant.id == variant_id,
            MenuVariant.menu_item_id == menu_item_id,
            MenuVariant.restaurant_id == restaurant_id,
        )
        return (await self.db.execute(stmt)).scalar_one_or_none()
