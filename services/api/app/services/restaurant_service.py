import math
import re
import secrets
import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from app.cache.invalidation import invalidate_restaurant_analytics
from app.core.exceptions import NotFoundError
from app.models.restaurant import MembershipRole, Restaurant
from app.repositories.audit_repository import AuditRepository
from app.repositories.restaurant_repository import RestaurantRepository
from app.schemas.common import PaginatedResponse, PaginationMeta
from app.schemas.restaurant import (
    RecentActivityItem,
    RestaurantCreate,
    RestaurantOverviewResponse,
    RestaurantResponse,
    RestaurantUpdate,
)


def _slugify(value: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")
    return base or "restaurant"


class RestaurantService:
    def __init__(
        self,
        db: AsyncSession,
        restaurant_repo: RestaurantRepository,
        audit_repo: AuditRepository,
    ) -> None:
        self.db = db
        self.restaurant_repo = restaurant_repo
        self.audit_repo = audit_repo

    async def _unique_slug(self, name: str) -> str:
        candidate = _slugify(name)[:140]
        if not await self.restaurant_repo.slug_exists(candidate):
            return candidate
        suffix = secrets.token_hex(3)
        return f"{candidate}-{suffix}"

    async def create_restaurant(
        self,
        owner_user_id: uuid.UUID,
        payload: RestaurantCreate,
    ) -> RestaurantResponse:
        slug = await self._unique_slug(payload.name)
        restaurant = await self.restaurant_repo.create_with_owner(
            owner_user_id,
            name=payload.name,
            slug=slug,
            description=payload.description,
            cuisine_type=payload.cuisine_type,
            email=payload.email,
            phone=payload.phone,
            address_line1=payload.address_line1,
            city=payload.city,
            state=payload.state,
            postal_code=payload.postal_code,
            country=payload.country,
            currency=payload.currency,
            timezone=payload.timezone,
        )
        await self.audit_repo.create_log(
            actor_user_id=owner_user_id,
            restaurant_id=restaurant.id,
            action="restaurant.created",
            entity_type="restaurant",
            entity_id=restaurant.id,
            metadata={"name": restaurant.name, "currency": restaurant.currency},
        )
        await self.db.commit()
        await invalidate_restaurant_analytics(restaurant.id)
        await self.db.refresh(restaurant)
        resp = RestaurantResponse.model_validate(restaurant)
        resp.role = MembershipRole.OWNER
        return resp

    async def list_restaurants(
        self,
        user_id: uuid.UUID,
        *,
        page: int = 1,
        page_size: int = 25,
    ) -> PaginatedResponse[RestaurantResponse]:
        offset = (page - 1) * page_size
        rows, total = await self.restaurant_repo.list_for_user(
            user_id,
            offset=offset,
            limit=page_size,
        )
        items: list[RestaurantResponse] = []
        for restaurant, role in rows:
            item = RestaurantResponse.model_validate(restaurant)
            item.role = role
            items.append(item)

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

    async def get_restaurant(
        self,
        restaurant_id: uuid.UUID,
        role: MembershipRole,
    ) -> RestaurantResponse:
        restaurant = await self.restaurant_repo.get_by_id(restaurant_id)
        if restaurant is None:
            raise NotFoundError("Restaurant not found.")
        resp = RestaurantResponse.model_validate(restaurant)
        resp.role = role
        return resp

    async def update_restaurant(
        self,
        restaurant_id: uuid.UUID,
        actor_user_id: uuid.UUID,
        payload: RestaurantUpdate,
    ) -> RestaurantResponse:
        restaurant = await self.restaurant_repo.get_by_id(restaurant_id)
        if restaurant is None:
            raise NotFoundError("Restaurant not found.")

        updates = payload.model_dump(exclude_unset=True)
        for field, value in updates.items():
            if field == "currency" and isinstance(value, str):
                value = value.upper()
            setattr(restaurant, field, value)

        await self.audit_repo.create_log(
            actor_user_id=actor_user_id,
            restaurant_id=restaurant.id,
            action="restaurant.updated",
            entity_type="restaurant",
            entity_id=restaurant.id,
            metadata={"updated_fields": sorted(updates.keys())},
        )
        await self.db.commit()
        await invalidate_restaurant_analytics(restaurant.id)
        await self.db.refresh(restaurant)
        resp = RestaurantResponse.model_validate(restaurant)
        resp.role = MembershipRole.OWNER
        return resp

    async def get_overview(
        self,
        restaurant_id: uuid.UUID,
        role: MembershipRole,
    ) -> RestaurantOverviewResponse:
        restaurant = await self.get_restaurant(restaurant_id, role)
        menus_count, categories_count, items_count, available_count, recent = (
            await self.restaurant_repo.get_overview_counts(restaurant_id)
        )
        return RestaurantOverviewResponse(
            restaurant=restaurant,
            total_menus=menus_count,
            total_categories=categories_count,
            total_items=items_count,
            available_items=available_count,
            recent_items=[RecentActivityItem.model_validate(i, from_attributes=True) for i in recent],
        )
