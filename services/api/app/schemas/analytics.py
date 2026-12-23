"""Pydantic response schemas for Phase 8 restaurant analytics."""

from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


class AnalyticsFilterMeta(BaseModel):
    start_date: datetime | None = None
    end_date: datetime | None = None
    menu_status: str | None = None
    category_id: UUID | None = None
    currency: str | None = None
    cache_hit: bool = False


class CurrencyPriceSummary(BaseModel):
    currency: str
    item_count: int
    min_price: float | None = None
    max_price: float | None = None
    avg_price: float | None = None


class PriceBucket(BaseModel):
    currency: str
    bucket_label: str
    min_inclusive: float
    max_exclusive: float | None = None
    item_count: int


class AnalyticsOverviewResponse(BaseModel):
    restaurant_id: UUID
    restaurant_name: str
    accessible_restaurants_count: int
    member_count: int | None = None
    total_menus: int
    draft_menus: int
    published_menus: int
    archived_menus: int
    total_categories: int
    total_items: int
    available_items: int
    unavailable_items: int
    items_without_description: int
    items_missing_or_invalid_price: int
    average_items_per_menu: float
    total_extraction_jobs: int
    jobs_requiring_review: int
    pending_approvals: int
    executed_approvals: int
    price_summaries: list[CurrencyPriceSummary] = Field(default_factory=list)
    meta: AnalyticsFilterMeta = Field(default_factory=AnalyticsFilterMeta)


class MenuSummaryRow(BaseModel):
    id: UUID
    name: str
    status: str
    currency: str
    is_active: bool
    category_count: int
    item_count: int
    available_item_count: int
    updated_at: datetime
    created_at: datetime


class MenuAnalyticsResponse(BaseModel):
    restaurant_id: UUID
    total_menus: int
    draft_menus: int
    published_menus: int
    archived_menus: int
    average_items_per_menu: float
    menus: list[MenuSummaryRow]
    total_count: int
    limit: int
    offset: int
    meta: AnalyticsFilterMeta = Field(default_factory=AnalyticsFilterMeta)


class CategoryDistributionRow(BaseModel):
    category_id: UUID
    category_name: str
    menu_id: UUID
    menu_name: str
    total_items: int
    available_items: int
    unavailable_items: int
    items_without_description: int


class CategoryAnalyticsResponse(BaseModel):
    restaurant_id: UUID
    total_categories: int
    categories: list[CategoryDistributionRow]
    total_count: int
    limit: int
    offset: int
    meta: AnalyticsFilterMeta = Field(default_factory=AnalyticsFilterMeta)


class DietaryCountRow(BaseModel):
    dietary_label: str
    item_count: int


class ItemAnalyticsResponse(BaseModel):
    restaurant_id: UUID
    total_items: int
    available_items: int
    unavailable_items: int
    availability_rate_percent: float
    items_without_description: int
    items_missing_or_invalid_price: int
    dietary_breakdown: list[DietaryCountRow] = Field(default_factory=list)
    price_summaries: list[CurrencyPriceSummary] = Field(default_factory=list)
    meta: AnalyticsFilterMeta = Field(default_factory=AnalyticsFilterMeta)


class PriceDistributionResponse(BaseModel):
    restaurant_id: UUID
    summaries: list[CurrencyPriceSummary] = Field(default_factory=list)
    buckets: list[PriceBucket] = Field(default_factory=list)
    meta: AnalyticsFilterMeta = Field(default_factory=AnalyticsFilterMeta)


class RecentExtractionRow(BaseModel):
    id: UUID
    status: str
    target_menu_name: str | None = None
    page_count: int
    created_at: datetime
    started_at: datetime | None = None
    completed_at: datetime | None = None
    processing_duration_seconds: float | None = None


class ExtractionAnalyticsResponse(BaseModel):
    restaurant_id: UUID
    total_jobs: int
    completed_jobs: int
    failed_jobs: int
    partially_completed_jobs: int
    pending_jobs: int
    needs_review_jobs: int
    average_processing_seconds: float | None = None
    recent_jobs: list[RecentExtractionRow] = Field(default_factory=list)
    meta: AnalyticsFilterMeta = Field(default_factory=AnalyticsFilterMeta)


class RecentApprovalRow(BaseModel):
    id: UUID
    operation_type: str
    mcp_tool_name: str
    status: str
    risk_level: str
    human_readable_summary: str
    created_at: datetime
    approved_at: datetime | None = None
    executed_at: datetime | None = None


class ApprovalAnalyticsResponse(BaseModel):
    restaurant_id: UUID
    total_requests: int
    pending_requests: int
    approved_requests: int
    rejected_requests: int
    expired_requests: int
    executed_operations: int
    failed_executions: int
    recent_approvals: list[RecentApprovalRow] = Field(default_factory=list)
    meta: AnalyticsFilterMeta = Field(default_factory=AnalyticsFilterMeta)


class OperationalActivityEvent(BaseModel):
    event_id: UUID
    event_type: str
    entity_type: str
    entity_id: UUID | None = None
    summary: str
    created_at: datetime
    metadata: dict[str, Any] = Field(default_factory=dict)


class ActivityAnalyticsResponse(BaseModel):
    restaurant_id: UUID
    events: list[OperationalActivityEvent] = Field(default_factory=list)
    total_count: int
    limit: int
    offset: int
    meta: AnalyticsFilterMeta = Field(default_factory=AnalyticsFilterMeta)


class CacheMetricsResponse(BaseModel):
    enabled: bool
    hits: int
    misses: int
    writes: int
    invalidations: int
    failures: int
    bypassed: int
    hit_rate_percent: float
