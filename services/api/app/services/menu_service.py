import math
import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from app.cache.invalidation import invalidate_restaurant_analytics
from app.core.exceptions import ConflictError, NotFoundError
from app.models.menu import (
    Menu,
    MenuCategory,
    MenuItem,
    MenuStatus,
    MenuVariant,
)
from app.repositories.audit_repository import AuditRepository
from app.repositories.menu_repository import MenuRepository
from app.schemas.common import PaginatedResponse, PaginationMeta
from app.schemas.menu import (
    CategoryCreate,
    CategoryReorderRequest,
    CategoryResponse,
    CategoryUpdate,
    ItemCreate,
    ItemResponse,
    ItemUpdate,
    MenuCreate,
    MenuResponse,
    MenuUpdate,
    VariantCreate,
    VariantResponse,
    VariantUpdate,
)


class MenuService:
    def __init__(
        self,
        db: AsyncSession,
        menu_repo: MenuRepository,
        audit_repo: AuditRepository,
    ) -> None:
        self.db = db
        self.menu_repo = menu_repo
        self.audit_repo = audit_repo

    # ---------- Menus ----------
    async def create_menu(
        self,
        restaurant_id: uuid.UUID,
        actor_user_id: uuid.UUID,
        payload: MenuCreate,
    ) -> MenuResponse:
        if await self.menu_repo.get_menu_by_name(restaurant_id, payload.name):
            raise ConflictError("A menu with this name already exists for this restaurant.")

        menu = Menu(
            restaurant_id=restaurant_id,
            name=payload.name.strip(),
            description=payload.description,
            currency=payload.currency.upper(),
            status=MenuStatus.DRAFT,
        )
        self.db.add(menu)
        await self.db.flush()

        await self.audit_repo.create_log(
            actor_user_id=actor_user_id,
            restaurant_id=restaurant_id,
            action="menu.created",
            entity_type="menu",
            entity_id=menu.id,
            metadata={"name": menu.name, "status": menu.status.value},
        )
        await self.db.commit()
        await invalidate_restaurant_analytics(restaurant_id)
        await self.db.refresh(menu)
        return MenuResponse.model_validate(menu)

    async def list_menus(
        self,
        restaurant_id: uuid.UUID,
        *,
        search: str | None = None,
        status: MenuStatus | None = None,
        sort_by: str = "updated_at",
        sort_dir: str = "desc",
        page: int = 1,
        page_size: int = 25,
    ) -> PaginatedResponse[MenuResponse]:
        offset = (page - 1) * page_size
        rows, total = await self.menu_repo.list_menus(
            restaurant_id,
            search=search,
            status=status,
            sort_by=sort_by,
            sort_dir=sort_dir,
            offset=offset,
            limit=page_size,
        )
        items: list[MenuResponse] = []
        for menu, item_count in rows:
            dto = MenuResponse.model_validate(menu)
            dto.item_count = item_count
            items.append(dto)

        total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
        return PaginatedResponse(
            items=items,
            meta=PaginationMeta(
                page=page,
                page_size=page_size,
                total=total,
                total_pages=total_pages,
            ),
        )

    async def get_menu(self, restaurant_id: uuid.UUID, menu_id: uuid.UUID) -> MenuResponse:
        menu = await self.menu_repo.get_menu(restaurant_id, menu_id)
        if menu is None:
            raise NotFoundError("Menu not found.")
        return MenuResponse.model_validate(menu)

    async def update_menu(
        self,
        restaurant_id: uuid.UUID,
        menu_id: uuid.UUID,
        actor_user_id: uuid.UUID,
        payload: MenuUpdate,
    ) -> MenuResponse:
        menu = await self.menu_repo.get_menu(restaurant_id, menu_id)
        if menu is None:
            raise NotFoundError("Menu not found.")

        updates = payload.model_dump(exclude_unset=True)
        if "name" in updates and updates["name"]:
            existing = await self.menu_repo.get_menu_by_name(restaurant_id, updates["name"])
            if existing and existing.id != menu.id:
                raise ConflictError("A menu with this name already exists.")
            updates["name"] = updates["name"].strip()

        for field, value in updates.items():
            setattr(menu, field, value)

        await self.audit_repo.create_log(
            actor_user_id=actor_user_id,
            restaurant_id=restaurant_id,
            action="menu.updated",
            entity_type="menu",
            entity_id=menu.id,
            metadata={"updated_fields": sorted(updates.keys())},
        )
        await self.db.commit()
        await invalidate_restaurant_analytics(restaurant_id)
        await self.db.refresh(menu)
        return MenuResponse.model_validate(menu)

    async def archive_menu(
        self,
        restaurant_id: uuid.UUID,
        menu_id: uuid.UUID,
        actor_user_id: uuid.UUID,
    ) -> None:
        menu = await self.menu_repo.get_menu(restaurant_id, menu_id)
        if menu is None:
            raise NotFoundError("Menu not found.")

        menu.status = MenuStatus.ARCHIVED
        menu.is_active = False

        await self.audit_repo.create_log(
            actor_user_id=actor_user_id,
            restaurant_id=restaurant_id,
            action="menu.archived",
            entity_type="menu",
            entity_id=menu.id,
        )
        await self.db.commit()
        await invalidate_restaurant_analytics(restaurant_id)

    # ---------- Categories ----------
    async def create_category(
        self,
        restaurant_id: uuid.UUID,
        menu_id: uuid.UUID,
        actor_user_id: uuid.UUID,
        payload: CategoryCreate,
    ) -> CategoryResponse:
        menu = await self.menu_repo.get_menu(restaurant_id, menu_id)
        if menu is None:
            raise NotFoundError("Menu not found.")

        if await self.menu_repo.get_category_by_name(restaurant_id, menu_id, payload.name):
            raise ConflictError("Category already exists in this menu.")

        category = MenuCategory(
            restaurant_id=restaurant_id,
            menu_id=menu_id,
            name=payload.name.strip(),
            description=payload.description,
            display_order=payload.display_order,
        )
        self.db.add(category)
        await self.db.flush()

        await self.audit_repo.create_log(
            actor_user_id=actor_user_id,
            restaurant_id=restaurant_id,
            action="category.created",
            entity_type="menu_category",
            entity_id=category.id,
            metadata={"menu_id": str(menu_id), "name": category.name},
        )
        await self.db.commit()
        await invalidate_restaurant_analytics(restaurant_id)
        await self.db.refresh(category)
        return CategoryResponse.model_validate(category)

    async def list_categories(
        self,
        restaurant_id: uuid.UUID,
        menu_id: uuid.UUID,
        *,
        search: str | None = None,
    ) -> list[CategoryResponse]:
        menu = await self.menu_repo.get_menu(restaurant_id, menu_id)
        if menu is None:
            raise NotFoundError("Menu not found.")
        cats = await self.menu_repo.list_categories(restaurant_id, menu_id, search=search)
        return [CategoryResponse.model_validate(c) for c in cats]

    async def update_category(
        self,
        restaurant_id: uuid.UUID,
        menu_id: uuid.UUID,
        category_id: uuid.UUID,
        actor_user_id: uuid.UUID,
        payload: CategoryUpdate,
    ) -> CategoryResponse:
        category = await self.menu_repo.get_category(restaurant_id, menu_id, category_id)
        if category is None:
            raise NotFoundError("Category not found.")

        updates = payload.model_dump(exclude_unset=True)
        if "name" in updates and updates["name"]:
            existing = await self.menu_repo.get_category_by_name(restaurant_id, menu_id, updates["name"])
            if existing and existing.id != category.id:
                raise ConflictError("Category already exists in this menu.")
            updates["name"] = updates["name"].strip()

        for field, value in updates.items():
            setattr(category, field, value)

        await self.audit_repo.create_log(
            actor_user_id=actor_user_id,
            restaurant_id=restaurant_id,
            action="category.updated",
            entity_type="menu_category",
            entity_id=category.id,
            metadata={"updated_fields": sorted(updates.keys())},
        )
        await self.db.commit()
        await invalidate_restaurant_analytics(restaurant_id)
        await self.db.refresh(category)
        return CategoryResponse.model_validate(category)

    async def reorder_categories(
        self,
        restaurant_id: uuid.UUID,
        menu_id: uuid.UUID,
        actor_user_id: uuid.UUID,
        payload: CategoryReorderRequest,
    ) -> list[CategoryResponse]:
        categories = await self.menu_repo.list_categories(restaurant_id, menu_id)
        cat_map = {c.id: c for c in categories}
        if len(payload.ordered_category_ids) != len(categories) or set(payload.ordered_category_ids) != set(cat_map.keys()):
            raise ConflictError("Reorder list must match all categories in the menu.")

        for idx, cid in enumerate(payload.ordered_category_ids):
            cat_map[cid].display_order = idx

        await self.audit_repo.create_log(
            actor_user_id=actor_user_id,
            restaurant_id=restaurant_id,
            action="category.reordered",
            entity_type="menu",
            entity_id=menu_id,
        )
        await self.db.commit()
        await invalidate_restaurant_analytics(restaurant_id)
        reordered = await self.menu_repo.list_categories(restaurant_id, menu_id)
        return [CategoryResponse.model_validate(c) for c in reordered]

    async def delete_category(
        self,
        restaurant_id: uuid.UUID,
        menu_id: uuid.UUID,
        category_id: uuid.UUID,
        actor_user_id: uuid.UUID,
    ) -> None:
        category = await self.menu_repo.get_category(restaurant_id, menu_id, category_id)
        if category is None:
            raise NotFoundError("Category not found.")

        await self.db.delete(category)
        await self.audit_repo.create_log(
            actor_user_id=actor_user_id,
            restaurant_id=restaurant_id,
            action="category.deleted",
            entity_type="menu_category",
            entity_id=category_id,
        )
        await self.db.commit()
        await invalidate_restaurant_analytics(restaurant_id)

    # ---------- Items ----------
    async def create_item(
        self,
        restaurant_id: uuid.UUID,
        menu_id: uuid.UUID,
        actor_user_id: uuid.UUID,
        payload: ItemCreate,
    ) -> ItemResponse:
        menu = await self.menu_repo.get_menu(restaurant_id, menu_id)
        if menu is None:
            raise NotFoundError("Menu not found.")

        category = await self.menu_repo.get_category(restaurant_id, menu_id, payload.category_id)
        if category is None:
            raise NotFoundError("Category not found in this menu.")

        if await self.menu_repo.get_item_by_name_in_category(restaurant_id, category.id, payload.name):
            raise ConflictError("An item with this name already exists in this category.")

        item = MenuItem(
            restaurant_id=restaurant_id,
            menu_id=menu_id,
            category_id=category.id,
            name=payload.name.strip(),
            description=payload.description,
            price=payload.price,
            currency=menu.currency,
            dietary_label=payload.dietary_label,
            is_available=payload.is_available,
            display_order=payload.display_order,
        )
        self.db.add(item)
        await self.db.flush()

        await self.audit_repo.create_log(
            actor_user_id=actor_user_id,
            restaurant_id=restaurant_id,
            action="menu_item.created",
            entity_type="menu_item",
            entity_id=item.id,
            metadata={"name": item.name, "price": str(item.price), "currency": item.currency},
        )
        await self.db.commit()
        await invalidate_restaurant_analytics(restaurant_id)
        created = await self.menu_repo.get_item(restaurant_id, menu_id, item.id)
        return ItemResponse.model_validate(created)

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
        page: int = 1,
        page_size: int = 25,
    ) -> PaginatedResponse[ItemResponse]:
        menu = await self.menu_repo.get_menu(restaurant_id, menu_id)
        if menu is None:
            raise NotFoundError("Menu not found.")

        offset = (page - 1) * page_size
        rows, total = await self.menu_repo.list_items(
            restaurant_id,
            menu_id,
            search=search,
            category_id=category_id,
            is_available=is_available,
            sort_by=sort_by,
            sort_dir=sort_dir,
            offset=offset,
            limit=page_size,
        )
        total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
        return PaginatedResponse(
            items=[ItemResponse.model_validate(i) for i in rows],
            meta=PaginationMeta(
                page=page,
                page_size=page_size,
                total=total,
                total_pages=total_pages,
            ),
        )

    async def get_item(
        self,
        restaurant_id: uuid.UUID,
        menu_id: uuid.UUID,
        item_id: uuid.UUID,
    ) -> ItemResponse:
        item = await self.menu_repo.get_item(restaurant_id, menu_id, item_id)
        if item is None:
            raise NotFoundError("Menu item not found.")
        return ItemResponse.model_validate(item)

    async def update_item(
        self,
        restaurant_id: uuid.UUID,
        menu_id: uuid.UUID,
        item_id: uuid.UUID,
        actor_user_id: uuid.UUID,
        payload: ItemUpdate,
    ) -> ItemResponse:
        item = await self.menu_repo.get_item(restaurant_id, menu_id, item_id)
        if item is None:
            raise NotFoundError("Menu item not found.")

        updates = payload.model_dump(exclude_unset=True)
        target_category_id = updates.get("category_id", item.category_id)
        if "category_id" in updates and updates["category_id"] is not None:
            category = await self.menu_repo.get_category(restaurant_id, menu_id, updates["category_id"])
            if category is None:
                raise NotFoundError("Target category not found in this menu.")

        target_name = updates.get("name", item.name)
        if "name" in updates or "category_id" in updates:
            existing = await self.menu_repo.get_item_by_name_in_category(
                restaurant_id, target_category_id, target_name
            )
            if existing and existing.id != item.id:
                raise ConflictError("An item with this name already exists in the target category.")

        if "name" in updates and updates["name"]:
            updates["name"] = updates["name"].strip()

        for field, value in updates.items():
            setattr(item, field, value)

        await self.audit_repo.create_log(
            actor_user_id=actor_user_id,
            restaurant_id=restaurant_id,
            action="menu_item.updated",
            entity_type="menu_item",
            entity_id=item.id,
            metadata={"updated_fields": sorted(updates.keys())},
        )
        await self.db.commit()
        await invalidate_restaurant_analytics(restaurant_id)
        updated = await self.menu_repo.get_item(restaurant_id, menu_id, item.id)
        return ItemResponse.model_validate(updated)

    async def set_item_availability(
        self,
        restaurant_id: uuid.UUID,
        menu_id: uuid.UUID,
        item_id: uuid.UUID,
        actor_user_id: uuid.UUID,
        is_available: bool,
    ) -> ItemResponse:
        item = await self.menu_repo.get_item(restaurant_id, menu_id, item_id)
        if item is None:
            raise NotFoundError("Menu item not found.")

        item.is_available = is_available
        await self.audit_repo.create_log(
            actor_user_id=actor_user_id,
            restaurant_id=restaurant_id,
            action="menu_item.availability_changed",
            entity_type="menu_item",
            entity_id=item.id,
            metadata={"is_available": is_available},
        )
        await self.db.commit()
        await invalidate_restaurant_analytics(restaurant_id)
        updated = await self.menu_repo.get_item(restaurant_id, menu_id, item.id)
        return ItemResponse.model_validate(updated)

    async def delete_item(
        self,
        restaurant_id: uuid.UUID,
        menu_id: uuid.UUID,
        item_id: uuid.UUID,
        actor_user_id: uuid.UUID,
    ) -> None:
        item = await self.menu_repo.get_item(restaurant_id, menu_id, item_id)
        if item is None:
            raise NotFoundError("Menu item not found.")

        await self.db.delete(item)
        await self.audit_repo.create_log(
            actor_user_id=actor_user_id,
            restaurant_id=restaurant_id,
            action="menu_item.deleted",
            entity_type="menu_item",
            entity_id=item_id,
        )
        await self.db.commit()
        await invalidate_restaurant_analytics(restaurant_id)

    # ---------- Variants ----------
    async def create_variant(
        self,
        restaurant_id: uuid.UUID,
        menu_id: uuid.UUID,
        item_id: uuid.UUID,
        actor_user_id: uuid.UUID,
        payload: VariantCreate,
    ) -> VariantResponse:
        item = await self.menu_repo.get_item(restaurant_id, menu_id, item_id)
        if item is None:
            raise NotFoundError("Menu item not found.")

        if any(v.name.lower() == payload.name.strip().lower() for v in item.variants):
            raise ConflictError("A variant with this name already exists for this item.")

        variant = MenuVariant(
            restaurant_id=restaurant_id,
            menu_item_id=item.id,
            name=payload.name.strip(),
            price=payload.price,
            is_available=payload.is_available,
            display_order=payload.display_order,
        )
        self.db.add(variant)
        await self.db.flush()

        await self.audit_repo.create_log(
            actor_user_id=actor_user_id,
            restaurant_id=restaurant_id,
            action="menu_variant.created",
            entity_type="menu_variant",
            entity_id=variant.id,
            metadata={"menu_item_id": str(item.id), "name": variant.name, "price": str(variant.price)},
        )
        await self.db.commit()
        await invalidate_restaurant_analytics(restaurant_id)
        await self.db.refresh(variant)
        return VariantResponse.model_validate(variant)

    async def update_variant(
        self,
        restaurant_id: uuid.UUID,
        menu_id: uuid.UUID,
        item_id: uuid.UUID,
        variant_id: uuid.UUID,
        actor_user_id: uuid.UUID,
        payload: VariantUpdate,
    ) -> VariantResponse:
        item = await self.menu_repo.get_item(restaurant_id, menu_id, item_id)
        if item is None:
            raise NotFoundError("Menu item not found.")

        variant = await self.menu_repo.get_variant(restaurant_id, item.id, variant_id)
        if variant is None:
            raise NotFoundError("Menu variant not found.")

        updates = payload.model_dump(exclude_unset=True)
        for field, value in updates.items():
            setattr(variant, field, value)

        await self.audit_repo.create_log(
            actor_user_id=actor_user_id,
            restaurant_id=restaurant_id,
            action="menu_variant.updated",
            entity_type="menu_variant",
            entity_id=variant.id,
            metadata={"updated_fields": sorted(updates.keys())},
        )
        await self.db.commit()
        await invalidate_restaurant_analytics(restaurant_id)
        await self.db.refresh(variant)
        return VariantResponse.model_validate(variant)

    async def delete_variant(
        self,
        restaurant_id: uuid.UUID,
        menu_id: uuid.UUID,
        item_id: uuid.UUID,
        variant_id: uuid.UUID,
        actor_user_id: uuid.UUID,
    ) -> None:
        item = await self.menu_repo.get_item(restaurant_id, menu_id, item_id)
        if item is None:
            raise NotFoundError("Menu item not found.")

        variant = await self.menu_repo.get_variant(restaurant_id, item.id, variant_id)
        if variant is None:
            raise NotFoundError("Menu variant not found.")

        await self.db.delete(variant)
        await self.audit_repo.create_log(
            actor_user_id=actor_user_id,
            restaurant_id=restaurant_id,
            action="menu_variant.deleted",
            entity_type="menu_variant",
            entity_id=variant_id,
        )
        await self.db.commit()
        await invalidate_restaurant_analytics(restaurant_id)
