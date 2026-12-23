"""Business service for Phase 8 restaurant analytics with Redis caching."""

from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID

import redis.asyncio as aioredis
from sqlalchemy.ext.asyncio import AsyncSession

from app.cache.analytics_cache import AnalyticsCache, get_analytics_cache
from app.core.config import get_settings
from app.core.exceptions import NotFoundError
from app.models.menu import MenuStatus
from app.repositories.analytics_repository import AnalyticsRepository
from app.repositories.restaurant_repository import RestaurantRepository
from app.schemas.analytics import (
    ActivityAnalyticsResponse,
    AnalyticsFilterMeta,
    AnalyticsOverviewResponse,
    ApprovalAnalyticsResponse,
    CacheMetricsResponse,
    CategoryAnalyticsResponse,
    ExtractionAnalyticsResponse,
    ItemAnalyticsResponse,
    MenuAnalyticsResponse,
    PriceDistributionResponse,
)


class AnalyticsService:
    """Provides tenant-scoped, cached restaurant analytics backed by SQL aggregations."""

    def __init__(
        self,
        db: AsyncSession,
        redis_client: aioredis.Redis | None = None,
        cache: AnalyticsCache | None = None,
    ) -> None:
        self.db = db
        self.redis = redis_client
        self.cache = cache or get_analytics_cache()
        self.repo = AnalyticsRepository(db)
        self.restaurant_repo = RestaurantRepository(db)
        self.settings = get_settings()

    async def _require_restaurant_name(self, restaurant_id: UUID) -> str:
        restaurant = await self.restaurant_repo.get_by_id(restaurant_id)
        if restaurant is None:
            raise NotFoundError("Restaurant not found.")
        return restaurant.name

    async def get_overview(
        self,
        restaurant_id: UUID,
        user_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        menu_status: MenuStatus | None = None,
        bypass_cache: bool = False,
    ) -> AnalyticsOverviewResponse:
        restaurant_name = await self._require_restaurant_name(restaurant_id)

        async def _load() -> dict[str, Any]:
            accessible_count = await self.repo.count_accessible_restaurants(user_id)
            member_count = await self.repo.count_restaurant_members(restaurant_id)
            menu_counts = await self.repo.get_menu_counts(
                restaurant_id, start_date=start_date, end_date=end_date, menu_status=menu_status
            )
            total_categories = await self.repo.count_categories(
                restaurant_id, menu_status=menu_status
            )
            item_counts = await self.repo.get_item_counts(
                restaurant_id, start_date=start_date, end_date=end_date, menu_status=menu_status
            )
            extractions = await self.repo.get_extraction_analytics(
                restaurant_id, start_date=start_date, end_date=end_date, recent_limit=0
            )
            approvals = await self.repo.get_approval_analytics(
                restaurant_id, start_date=start_date, end_date=end_date, recent_limit=0
            )
            price_summaries = await self.repo.get_price_summaries_by_currency(
                restaurant_id, start_date=start_date, end_date=end_date
            )
            total_menus = menu_counts["total_menus"]
            avg_items = (
                round(item_counts["total_items"] / total_menus, 2)
                if total_menus > 0
                else 0.0
            )
            return {
                "restaurant_id": str(restaurant_id),
                "restaurant_name": restaurant_name,
                "accessible_restaurants_count": accessible_count,
                "member_count": member_count,
                **menu_counts,
                "total_categories": total_categories,
                **item_counts,
                "average_items_per_menu": avg_items,
                "total_extraction_jobs": extractions["total_jobs"],
                "jobs_requiring_review": extractions["needs_review_jobs"],
                "pending_approvals": approvals["pending_requests"],
                "executed_approvals": approvals["executed_operations"],
                "price_summaries": price_summaries,
            }

        payload, cache_hit = await self.cache.get_or_set(
            self.redis,
            restaurant_id,
            "overview",
            self.settings.analytics_cache_ttl_overview_seconds,
            _load,
            params={
                "user_id": user_id,
                "start_date": start_date,
                "end_date": end_date,
                "menu_status": menu_status.value if menu_status else None,
            },
            bypass_cache=bypass_cache,
        )
        return AnalyticsOverviewResponse(
            **payload,
            meta=AnalyticsFilterMeta(
                start_date=start_date,
                end_date=end_date,
                menu_status=menu_status.value if menu_status else None,
                cache_hit=cache_hit,
            ),
        )

    async def get_menus_analytics(
        self,
        restaurant_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        menu_status: MenuStatus | None = None,
        limit: int = 20,
        offset: int = 0,
        bypass_cache: bool = False,
    ) -> MenuAnalyticsResponse:
        await self._require_restaurant_name(restaurant_id)

        async def _load() -> dict[str, Any]:
            counts = await self.repo.get_menu_counts(
                restaurant_id, start_date=start_date, end_date=end_date, menu_status=menu_status
            )
            item_counts = await self.repo.get_item_counts(
                restaurant_id, start_date=start_date, end_date=end_date, menu_status=menu_status
            )
            menus, total_count = await self.repo.get_menu_summaries(
                restaurant_id,
                start_date=start_date,
                end_date=end_date,
                menu_status=menu_status,
                limit=limit,
                offset=offset,
            )
            avg_items = (
                round(item_counts["total_items"] / counts["total_menus"], 2)
                if counts["total_menus"] > 0
                else 0.0
            )
            return {
                "restaurant_id": str(restaurant_id),
                **counts,
                "average_items_per_menu": avg_items,
                "menus": menus,
                "total_count": total_count,
                "limit": limit,
                "offset": offset,
            }

        payload, cache_hit = await self.cache.get_or_set(
            self.redis,
            restaurant_id,
            "menus",
            self.settings.analytics_cache_ttl_menu_seconds,
            _load,
            params={
                "start_date": start_date,
                "end_date": end_date,
                "menu_status": menu_status.value if menu_status else None,
                "limit": limit,
                "offset": offset,
            },
            bypass_cache=bypass_cache,
        )
        return MenuAnalyticsResponse(
            **payload,
            meta=AnalyticsFilterMeta(
                start_date=start_date,
                end_date=end_date,
                menu_status=menu_status.value if menu_status else None,
                cache_hit=cache_hit,
            ),
        )

    async def get_categories_analytics(
        self,
        restaurant_id: UUID,
        menu_status: MenuStatus | None = None,
        limit: int = 50,
        offset: int = 0,
        bypass_cache: bool = False,
    ) -> CategoryAnalyticsResponse:
        await self._require_restaurant_name(restaurant_id)

        async def _load() -> dict[str, Any]:
            categories, total_count = await self.repo.get_category_distribution(
                restaurant_id, menu_status=menu_status, limit=limit, offset=offset
            )
            return {
                "restaurant_id": str(restaurant_id),
                "total_categories": total_count,
                "categories": categories,
                "total_count": total_count,
                "limit": limit,
                "offset": offset,
            }

        payload, cache_hit = await self.cache.get_or_set(
            self.redis,
            restaurant_id,
            "categories",
            self.settings.analytics_cache_ttl_category_seconds,
            _load,
            params={
                "menu_status": menu_status.value if menu_status else None,
                "limit": limit,
                "offset": offset,
            },
            bypass_cache=bypass_cache,
        )
        return CategoryAnalyticsResponse(
            **payload,
            meta=AnalyticsFilterMeta(
                menu_status=menu_status.value if menu_status else None,
                cache_hit=cache_hit,
            ),
        )

    async def get_items_analytics(
        self,
        restaurant_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        menu_status: MenuStatus | None = None,
        category_id: UUID | None = None,
        currency: str | None = None,
        bypass_cache: bool = False,
    ) -> ItemAnalyticsResponse:
        await self._require_restaurant_name(restaurant_id)

        async def _load() -> dict[str, Any]:
            counts = await self.repo.get_item_counts(
                restaurant_id,
                start_date=start_date,
                end_date=end_date,
                menu_status=menu_status,
                category_id=category_id,
                currency=currency,
            )
            dietary = await self.repo.get_dietary_breakdown(
                restaurant_id,
                start_date=start_date,
                end_date=end_date,
                category_id=category_id,
                currency=currency,
            )
            price_summaries = await self.repo.get_price_summaries_by_currency(
                restaurant_id,
                start_date=start_date,
                end_date=end_date,
                category_id=category_id,
                currency=currency,
            )
            total = counts["total_items"]
            avail_rate = (
                round((counts["available_items"] / total) * 100, 2) if total > 0 else 0.0
            )
            return {
                "restaurant_id": str(restaurant_id),
                **counts,
                "availability_rate_percent": avail_rate,
                "dietary_breakdown": dietary,
                "price_summaries": price_summaries,
            }

        payload, cache_hit = await self.cache.get_or_set(
            self.redis,
            restaurant_id,
            "items",
            self.settings.analytics_cache_ttl_menu_seconds,
            _load,
            params={
                "start_date": start_date,
                "end_date": end_date,
                "menu_status": menu_status.value if menu_status else None,
                "category_id": category_id,
                "currency": currency,
            },
            bypass_cache=bypass_cache,
        )
        return ItemAnalyticsResponse(
            **payload,
            meta=AnalyticsFilterMeta(
                start_date=start_date,
                end_date=end_date,
                menu_status=menu_status.value if menu_status else None,
                category_id=category_id,
                currency=currency.upper() if currency else None,
                cache_hit=cache_hit,
            ),
        )

    async def get_price_distribution(
        self,
        restaurant_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        category_id: UUID | None = None,
        currency: str | None = None,
        bypass_cache: bool = False,
    ) -> PriceDistributionResponse:
        await self._require_restaurant_name(restaurant_id)

        async def _load() -> dict[str, Any]:
            summaries = await self.repo.get_price_summaries_by_currency(
                restaurant_id,
                start_date=start_date,
                end_date=end_date,
                category_id=category_id,
                currency=currency,
            )
            buckets = await self.repo.get_price_buckets_by_currency(
                restaurant_id,
                start_date=start_date,
                end_date=end_date,
                category_id=category_id,
                currency=currency,
            )
            return {
                "restaurant_id": str(restaurant_id),
                "summaries": summaries,
                "buckets": buckets,
            }

        payload, cache_hit = await self.cache.get_or_set(
            self.redis,
            restaurant_id,
            "price_distribution",
            self.settings.analytics_cache_ttl_menu_seconds,
            _load,
            params={
                "start_date": start_date,
                "end_date": end_date,
                "category_id": category_id,
                "currency": currency,
            },
            bypass_cache=bypass_cache,
        )
        return PriceDistributionResponse(
            **payload,
            meta=AnalyticsFilterMeta(
                start_date=start_date,
                end_date=end_date,
                category_id=category_id,
                currency=currency.upper() if currency else None,
                cache_hit=cache_hit,
            ),
        )

    async def get_extractions_analytics(
        self,
        restaurant_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        recent_limit: int = 10,
        bypass_cache: bool = False,
    ) -> ExtractionAnalyticsResponse:
        await self._require_restaurant_name(restaurant_id)

        async def _load() -> dict[str, Any]:
            data = await self.repo.get_extraction_analytics(
                restaurant_id,
                start_date=start_date,
                end_date=end_date,
                recent_limit=recent_limit,
            )
            return {"restaurant_id": str(restaurant_id), **data}

        payload, cache_hit = await self.cache.get_or_set(
            self.redis,
            restaurant_id,
            "extractions",
            self.settings.analytics_cache_ttl_extraction_seconds,
            _load,
            params={
                "start_date": start_date,
                "end_date": end_date,
                "recent_limit": recent_limit,
            },
            bypass_cache=bypass_cache,
        )
        return ExtractionAnalyticsResponse(
            **payload,
            meta=AnalyticsFilterMeta(
                start_date=start_date,
                end_date=end_date,
                cache_hit=cache_hit,
            ),
        )

    async def get_approvals_analytics(
        self,
        restaurant_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        recent_limit: int = 10,
        bypass_cache: bool = False,
    ) -> ApprovalAnalyticsResponse:
        await self._require_restaurant_name(restaurant_id)

        async def _load() -> dict[str, Any]:
            data = await self.repo.get_approval_analytics(
                restaurant_id,
                start_date=start_date,
                end_date=end_date,
                recent_limit=recent_limit,
            )
            return {"restaurant_id": str(restaurant_id), **data}

        payload, cache_hit = await self.cache.get_or_set(
            self.redis,
            restaurant_id,
            "approvals",
            self.settings.analytics_cache_ttl_approval_seconds,
            _load,
            params={
                "start_date": start_date,
                "end_date": end_date,
                "recent_limit": recent_limit,
            },
            bypass_cache=bypass_cache,
        )
        return ApprovalAnalyticsResponse(
            **payload,
            meta=AnalyticsFilterMeta(
                start_date=start_date,
                end_date=end_date,
                cache_hit=cache_hit,
            ),
        )

    async def get_activity_analytics(
        self,
        restaurant_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        limit: int = 20,
        offset: int = 0,
        bypass_cache: bool = False,
    ) -> ActivityAnalyticsResponse:
        await self._require_restaurant_name(restaurant_id)

        async def _load() -> dict[str, Any]:
            events, total_count = await self.repo.get_recent_activity(
                restaurant_id,
                start_date=start_date,
                end_date=end_date,
                limit=limit,
                offset=offset,
            )
            return {
                "restaurant_id": str(restaurant_id),
                "events": events,
                "total_count": total_count,
                "limit": limit,
                "offset": offset,
            }

        payload, cache_hit = await self.cache.get_or_set(
            self.redis,
            restaurant_id,
            "activity",
            self.settings.analytics_cache_ttl_overview_seconds,
            _load,
            params={
                "start_date": start_date,
                "end_date": end_date,
                "limit": limit,
                "offset": offset,
            },
            bypass_cache=bypass_cache,
        )
        return ActivityAnalyticsResponse(
            **payload,
            meta=AnalyticsFilterMeta(
                start_date=start_date,
                end_date=end_date,
                cache_hit=cache_hit,
            ),
        )

    def get_cache_metrics(self) -> CacheMetricsResponse:
        snap = self.cache.metrics.to_dict()
        return CacheMetricsResponse(
            enabled=self.settings.analytics_cache_enabled,
            **snap,
        )
