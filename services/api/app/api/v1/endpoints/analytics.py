"""Versioned FastAPI analytics endpoints (Phase 8)."""

from __future__ import annotations

from datetime import datetime
import uuid

from fastapi import APIRouter, Depends, Query
import redis.asyncio as aioredis
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import get_current_user, require_restaurant_role
from app.database.session import get_db, get_redis
from app.models.menu import MenuStatus
from app.models.restaurant import MembershipRole, RestaurantMembership
from app.models.user import User
from app.schemas.analytics import (
    ActivityAnalyticsResponse,
    AnalyticsOverviewResponse,
    ApprovalAnalyticsResponse,
    CacheMetricsResponse,
    CategoryAnalyticsResponse,
    ExtractionAnalyticsResponse,
    ItemAnalyticsResponse,
    MenuAnalyticsResponse,
    PriceDistributionResponse,
)
from app.services.analytics_service import AnalyticsService

router = APIRouter(tags=["analytics"])

ALL_ROLES = {MembershipRole.OWNER, MembershipRole.MANAGER, MembershipRole.STAFF}
MANAGEMENT_ROLES = {MembershipRole.OWNER, MembershipRole.MANAGER}


def _service(db: AsyncSession, redis_client: aioredis.Redis) -> AnalyticsService:
    return AnalyticsService(db=db, redis_client=redis_client)


@router.get(
    "/restaurants/{restaurant_id}/analytics/overview",
    response_model=AnalyticsOverviewResponse,
)
async def get_restaurant_analytics_overview(
    restaurant_id: uuid.UUID,
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    menu_status: MenuStatus | None = Query(default=None),
    bypass_cache: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    _membership: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    db: AsyncSession = Depends(get_db),
    redis_client: aioredis.Redis = Depends(get_redis),
) -> AnalyticsOverviewResponse:
    return await _service(db, redis_client).get_overview(
        restaurant_id=restaurant_id,
        user_id=current_user.id,
        start_date=start_date,
        end_date=end_date,
        menu_status=menu_status,
        bypass_cache=bypass_cache,
    )


@router.get(
    "/restaurants/{restaurant_id}/analytics/menus",
    response_model=MenuAnalyticsResponse,
)
async def get_restaurant_analytics_menus(
    restaurant_id: uuid.UUID,
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    menu_status: MenuStatus | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    bypass_cache: bool = Query(default=False),
    _membership: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    db: AsyncSession = Depends(get_db),
    redis_client: aioredis.Redis = Depends(get_redis),
) -> MenuAnalyticsResponse:
    return await _service(db, redis_client).get_menus_analytics(
        restaurant_id=restaurant_id,
        start_date=start_date,
        end_date=end_date,
        menu_status=menu_status,
        limit=limit,
        offset=offset,
        bypass_cache=bypass_cache,
    )


@router.get(
    "/restaurants/{restaurant_id}/analytics/categories",
    response_model=CategoryAnalyticsResponse,
)
async def get_restaurant_analytics_categories(
    restaurant_id: uuid.UUID,
    menu_status: MenuStatus | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    bypass_cache: bool = Query(default=False),
    _membership: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    db: AsyncSession = Depends(get_db),
    redis_client: aioredis.Redis = Depends(get_redis),
) -> CategoryAnalyticsResponse:
    return await _service(db, redis_client).get_categories_analytics(
        restaurant_id=restaurant_id,
        menu_status=menu_status,
        limit=limit,
        offset=offset,
        bypass_cache=bypass_cache,
    )


@router.get(
    "/restaurants/{restaurant_id}/analytics/items",
    response_model=ItemAnalyticsResponse,
)
async def get_restaurant_analytics_items(
    restaurant_id: uuid.UUID,
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    menu_status: MenuStatus | None = Query(default=None),
    category_id: uuid.UUID | None = Query(default=None),
    currency: str | None = Query(default=None, min_length=3, max_length=3),
    bypass_cache: bool = Query(default=False),
    _membership: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    db: AsyncSession = Depends(get_db),
    redis_client: aioredis.Redis = Depends(get_redis),
) -> ItemAnalyticsResponse:
    return await _service(db, redis_client).get_items_analytics(
        restaurant_id=restaurant_id,
        start_date=start_date,
        end_date=end_date,
        menu_status=menu_status,
        category_id=category_id,
        currency=currency,
        bypass_cache=bypass_cache,
    )


@router.get(
    "/restaurants/{restaurant_id}/analytics/price-distribution",
    response_model=PriceDistributionResponse,
)
async def get_restaurant_analytics_price_distribution(
    restaurant_id: uuid.UUID,
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    category_id: uuid.UUID | None = Query(default=None),
    currency: str | None = Query(default=None, min_length=3, max_length=3),
    bypass_cache: bool = Query(default=False),
    _membership: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    db: AsyncSession = Depends(get_db),
    redis_client: aioredis.Redis = Depends(get_redis),
) -> PriceDistributionResponse:
    return await _service(db, redis_client).get_price_distribution(
        restaurant_id=restaurant_id,
        start_date=start_date,
        end_date=end_date,
        category_id=category_id,
        currency=currency,
        bypass_cache=bypass_cache,
    )


@router.get(
    "/restaurants/{restaurant_id}/analytics/extractions",
    response_model=ExtractionAnalyticsResponse,
)
async def get_restaurant_analytics_extractions(
    restaurant_id: uuid.UUID,
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    recent_limit: int = Query(default=10, ge=1, le=50),
    bypass_cache: bool = Query(default=False),
    _membership: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    db: AsyncSession = Depends(get_db),
    redis_client: aioredis.Redis = Depends(get_redis),
) -> ExtractionAnalyticsResponse:
    return await _service(db, redis_client).get_extractions_analytics(
        restaurant_id=restaurant_id,
        start_date=start_date,
        end_date=end_date,
        recent_limit=recent_limit,
        bypass_cache=bypass_cache,
    )


@router.get(
    "/restaurants/{restaurant_id}/analytics/approvals",
    response_model=ApprovalAnalyticsResponse,
)
async def get_restaurant_analytics_approvals(
    restaurant_id: uuid.UUID,
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    recent_limit: int = Query(default=10, ge=1, le=50),
    bypass_cache: bool = Query(default=False),
    _membership: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    db: AsyncSession = Depends(get_db),
    redis_client: aioredis.Redis = Depends(get_redis),
) -> ApprovalAnalyticsResponse:
    return await _service(db, redis_client).get_approvals_analytics(
        restaurant_id=restaurant_id,
        start_date=start_date,
        end_date=end_date,
        recent_limit=recent_limit,
        bypass_cache=bypass_cache,
    )


@router.get(
    "/restaurants/{restaurant_id}/analytics/activity",
    response_model=ActivityAnalyticsResponse,
)
async def get_restaurant_analytics_activity(
    restaurant_id: uuid.UUID,
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    bypass_cache: bool = Query(default=False),
    _membership: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    db: AsyncSession = Depends(get_db),
    redis_client: aioredis.Redis = Depends(get_redis),
) -> ActivityAnalyticsResponse:
    return await _service(db, redis_client).get_activity_analytics(
        restaurant_id=restaurant_id,
        start_date=start_date,
        end_date=end_date,
        limit=limit,
        offset=offset,
        bypass_cache=bypass_cache,
    )


@router.get(
    "/restaurants/{restaurant_id}/analytics/cache-metrics",
    response_model=CacheMetricsResponse,
)
async def get_analytics_cache_metrics(
    restaurant_id: uuid.UUID,
    _membership: RestaurantMembership = Depends(require_restaurant_role(MANAGEMENT_ROLES)),
    db: AsyncSession = Depends(get_db),
    redis_client: aioredis.Redis = Depends(get_redis),
) -> CacheMetricsResponse:
    return _service(db, redis_client).get_cache_metrics()
