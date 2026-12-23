"""Server-side SQL aggregation repository for Phase 8 restaurant analytics."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import String, case, cast, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.approval import ApprovalRequest, ApprovalStatus
from app.models.audit_log import AuditLog
from app.models.extraction import ExtractionJobStatus, MenuExtractionJob
from app.models.menu import DietaryLabel, Menu, MenuCategory, MenuItem, MenuStatus
from app.models.restaurant import RestaurantMembership


def _to_float(value: Any) -> float | None:
    if value is None:
        return None
    return round(float(value), 2)


class AnalyticsRepository:
    """Executes tenant-scoped SQL aggregations without downloading bulk rows."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def count_accessible_restaurants(self, user_id: UUID) -> int:
        stmt = select(func.count(RestaurantMembership.id)).where(
            RestaurantMembership.user_id == user_id
        )
        return int((await self.db.execute(stmt)).scalar_one() or 0)

    async def count_restaurant_members(self, restaurant_id: UUID) -> int:
        stmt = select(func.count(RestaurantMembership.id)).where(
            RestaurantMembership.restaurant_id == restaurant_id
        )
        return int((await self.db.execute(stmt)).scalar_one() or 0)

    async def get_menu_counts(
        self,
        restaurant_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        menu_status: MenuStatus | None = None,
    ) -> dict[str, int]:
        stmt = select(
            func.count(Menu.id).label("total_menus"),
            func.coalesce(
                func.sum(case((Menu.status == MenuStatus.DRAFT, 1), else_=0)), 0
            ).label("draft_menus"),
            func.coalesce(
                func.sum(case((Menu.status == MenuStatus.PUBLISHED, 1), else_=0)), 0
            ).label("published_menus"),
            func.coalesce(
                func.sum(case((Menu.status == MenuStatus.ARCHIVED, 1), else_=0)), 0
            ).label("archived_menus"),
        ).where(Menu.restaurant_id == restaurant_id)

        if start_date is not None:
            stmt = stmt.where(Menu.created_at >= start_date)
        if end_date is not None:
            stmt = stmt.where(Menu.created_at <= end_date)
        if menu_status is not None:
            stmt = stmt.where(Menu.status == menu_status)

        row = (await self.db.execute(stmt)).one()
        return {
            "total_menus": int(row.total_menus or 0),
            "draft_menus": int(row.draft_menus or 0),
            "published_menus": int(row.published_menus or 0),
            "archived_menus": int(row.archived_menus or 0),
        }

    async def count_categories(
        self,
        restaurant_id: UUID,
        menu_status: MenuStatus | None = None,
    ) -> int:
        stmt = select(func.count(MenuCategory.id)).where(
            MenuCategory.restaurant_id == restaurant_id
        )
        if menu_status is not None:
            stmt = stmt.join(Menu, Menu.id == MenuCategory.menu_id).where(
                Menu.status == menu_status
            )
        return int((await self.db.execute(stmt)).scalar_one() or 0)

    async def get_item_counts(
        self,
        restaurant_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        menu_status: MenuStatus | None = None,
        category_id: UUID | None = None,
        currency: str | None = None,
    ) -> dict[str, int]:
        stmt = select(
            func.count(MenuItem.id).label("total_items"),
            func.coalesce(
                func.sum(case((MenuItem.is_available.is_(True), 1), else_=0)), 0
            ).label("available_items"),
            func.coalesce(
                func.sum(case((MenuItem.is_available.is_(False), 1), else_=0)), 0
            ).label("unavailable_items"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            or_(
                                MenuItem.description.is_(None),
                                func.length(func.trim(MenuItem.description)) == 0,
                            ),
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("items_without_description"),
            func.coalesce(
                func.sum(
                    case(
                        (or_(MenuItem.price.is_(None), MenuItem.price <= 0), 1),
                        else_=0,
                    )
                ),
                0,
            ).label("items_missing_or_invalid_price"),
        ).where(MenuItem.restaurant_id == restaurant_id)

        if menu_status is not None:
            stmt = stmt.join(Menu, Menu.id == MenuItem.menu_id).where(
                Menu.status == menu_status
            )
        if start_date is not None:
            stmt = stmt.where(MenuItem.created_at >= start_date)
        if end_date is not None:
            stmt = stmt.where(MenuItem.created_at <= end_date)
        if category_id is not None:
            stmt = stmt.where(MenuItem.category_id == category_id)
        if currency is not None:
            stmt = stmt.where(MenuItem.currency == currency.upper())

        row = (await self.db.execute(stmt)).one()
        return {
            "total_items": int(row.total_items or 0),
            "available_items": int(row.available_items or 0),
            "unavailable_items": int(row.unavailable_items or 0),
            "items_without_description": int(row.items_without_description or 0),
            "items_missing_or_invalid_price": int(row.items_missing_or_invalid_price or 0),
        }

    async def get_dietary_breakdown(
        self,
        restaurant_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        category_id: UUID | None = None,
        currency: str | None = None,
    ) -> list[dict[str, Any]]:
        stmt = (
            select(
                MenuItem.dietary_label.label("dietary_label"),
                func.count(MenuItem.id).label("item_count"),
            )
            .where(MenuItem.restaurant_id == restaurant_id)
            .group_by(MenuItem.dietary_label)
            .order_by(func.count(MenuItem.id).desc())
        )
        if start_date is not None:
            stmt = stmt.where(MenuItem.created_at >= start_date)
        if end_date is not None:
            stmt = stmt.where(MenuItem.created_at <= end_date)
        if category_id is not None:
            stmt = stmt.where(MenuItem.category_id == category_id)
        if currency is not None:
            stmt = stmt.where(MenuItem.currency == currency.upper())

        rows = (await self.db.execute(stmt)).all()
        return [
            {
                "dietary_label": (
                    r.dietary_label.value
                    if isinstance(r.dietary_label, DietaryLabel)
                    else str(r.dietary_label)
                ),
                "item_count": int(r.item_count or 0),
            }
            for r in rows
        ]

    async def get_price_summaries_by_currency(
        self,
        restaurant_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        category_id: UUID | None = None,
        currency: str | None = None,
    ) -> list[dict[str, Any]]:
        """Compute min/max/avg prices strictly grouped by currency."""
        stmt = (
            select(
                MenuItem.currency.label("currency"),
                func.count(MenuItem.id).label("item_count"),
                func.min(MenuItem.price).label("min_price"),
                func.max(MenuItem.price).label("max_price"),
                func.avg(MenuItem.price).label("avg_price"),
            )
            .where(MenuItem.restaurant_id == restaurant_id, MenuItem.price > 0)
            .group_by(MenuItem.currency)
            .order_by(func.count(MenuItem.id).desc(), MenuItem.currency.asc())
        )
        if start_date is not None:
            stmt = stmt.where(MenuItem.created_at >= start_date)
        if end_date is not None:
            stmt = stmt.where(MenuItem.created_at <= end_date)
        if category_id is not None:
            stmt = stmt.where(MenuItem.category_id == category_id)
        if currency is not None:
            stmt = stmt.where(MenuItem.currency == currency.upper())

        rows = (await self.db.execute(stmt)).all()
        return [
            {
                "currency": str(r.currency),
                "item_count": int(r.item_count or 0),
                "min_price": _to_float(r.min_price),
                "max_price": _to_float(r.max_price),
                "avg_price": _to_float(r.avg_price),
            }
            for r in rows
        ]

    async def get_price_buckets_by_currency(
        self,
        restaurant_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        category_id: UUID | None = None,
        currency: str | None = None,
    ) -> list[dict[str, Any]]:
        """Aggregate price distribution buckets per currency in SQL."""
        bucket_expr = case(
            (MenuItem.price < Decimal("10"), "0_10"),
            (MenuItem.price < Decimal("25"), "10_25"),
            (MenuItem.price < Decimal("50"), "25_50"),
            (MenuItem.price < Decimal("100"), "50_100"),
            else_="100_plus",
        )
        stmt = (
            select(
                MenuItem.currency.label("currency"),
                bucket_expr.label("bucket_key"),
                func.count(MenuItem.id).label("item_count"),
            )
            .where(MenuItem.restaurant_id == restaurant_id, MenuItem.price > 0)
            .group_by(MenuItem.currency, bucket_expr)
            .order_by(MenuItem.currency.asc())
        )
        if start_date is not None:
            stmt = stmt.where(MenuItem.created_at >= start_date)
        if end_date is not None:
            stmt = stmt.where(MenuItem.created_at <= end_date)
        if category_id is not None:
            stmt = stmt.where(MenuItem.category_id == category_id)
        if currency is not None:
            stmt = stmt.where(MenuItem.currency == currency.upper())

        bucket_meta = {
            "0_10": ("< 10", 0.0, 10.0),
            "10_25": ("10 - 24.99", 10.0, 25.0),
            "25_50": ("25 - 49.99", 25.0, 50.0),
            "50_100": ("50 - 99.99", 50.0, 100.0),
            "100_plus": ("100+", 100.0, None),
        }
        order_index = {"0_10": 0, "10_25": 1, "25_50": 2, "50_100": 3, "100_plus": 4}
        rows = (await self.db.execute(stmt)).all()
        rows_sorted = sorted(
            rows,
            key=lambda r: (str(r.currency), order_index.get(str(r.bucket_key), 99)),
        )
        result: list[dict[str, Any]] = []
        for r in rows_sorted:
            label, lo, hi = bucket_meta[str(r.bucket_key)]
            result.append(
                {
                    "currency": str(r.currency),
                    "bucket_label": label,
                    "min_inclusive": lo,
                    "max_exclusive": hi,
                    "item_count": int(r.item_count or 0),
                }
            )
        return result

    async def get_menu_summaries(
        self,
        restaurant_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        menu_status: MenuStatus | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[dict[str, Any]], int]:
        count_stmt = select(func.count(Menu.id)).where(
            Menu.restaurant_id == restaurant_id
        )
        if start_date is not None:
            count_stmt = count_stmt.where(Menu.created_at >= start_date)
        if end_date is not None:
            count_stmt = count_stmt.where(Menu.created_at <= end_date)
        if menu_status is not None:
            count_stmt = count_stmt.where(Menu.status == menu_status)
        total_count = int((await self.db.execute(count_stmt)).scalar_one() or 0)

        cat_subq = (
            select(
                MenuCategory.menu_id.label("menu_id"),
                func.count(MenuCategory.id).label("category_count"),
            )
            .where(MenuCategory.restaurant_id == restaurant_id)
            .group_by(MenuCategory.menu_id)
            .subquery()
        )
        item_subq = (
            select(
                MenuItem.menu_id.label("menu_id"),
                func.count(MenuItem.id).label("item_count"),
                func.coalesce(
                    func.sum(case((MenuItem.is_available.is_(True), 1), else_=0)), 0
                ).label("available_item_count"),
            )
            .where(MenuItem.restaurant_id == restaurant_id)
            .group_by(MenuItem.menu_id)
            .subquery()
        )

        stmt = (
            select(
                Menu.id,
                Menu.name,
                Menu.status,
                Menu.currency,
                Menu.is_active,
                Menu.updated_at,
                Menu.created_at,
                func.coalesce(cat_subq.c.category_count, 0).label("category_count"),
                func.coalesce(item_subq.c.item_count, 0).label("item_count"),
                func.coalesce(item_subq.c.available_item_count, 0).label(
                    "available_item_count"
                ),
            )
            .outerjoin(cat_subq, cat_subq.c.menu_id == Menu.id)
            .outerjoin(item_subq, item_subq.c.menu_id == Menu.id)
            .where(Menu.restaurant_id == restaurant_id)
            .order_by(Menu.updated_at.desc())
            .limit(limit)
            .offset(offset)
        )
        if start_date is not None:
            stmt = stmt.where(Menu.created_at >= start_date)
        if end_date is not None:
            stmt = stmt.where(Menu.created_at <= end_date)
        if menu_status is not None:
            stmt = stmt.where(Menu.status == menu_status)

        rows = (await self.db.execute(stmt)).all()
        items = [
            {
                "id": r.id,
                "name": r.name,
                "status": r.status.value if isinstance(r.status, MenuStatus) else str(r.status),
                "currency": r.currency,
                "is_active": bool(r.is_active),
                "category_count": int(r.category_count or 0),
                "item_count": int(r.item_count or 0),
                "available_item_count": int(r.available_item_count or 0),
                "updated_at": r.updated_at,
                "created_at": r.created_at,
            }
            for r in rows
        ]
        return items, total_count

    async def get_category_distribution(
        self,
        restaurant_id: UUID,
        menu_status: MenuStatus | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> tuple[list[dict[str, Any]], int]:
        count_stmt = (
            select(func.count(MenuCategory.id))
            .join(Menu, Menu.id == MenuCategory.menu_id)
            .where(MenuCategory.restaurant_id == restaurant_id)
        )
        if menu_status is not None:
            count_stmt = count_stmt.where(Menu.status == menu_status)
        total_count = int((await self.db.execute(count_stmt)).scalar_one() or 0)

        stmt = (
            select(
                MenuCategory.id.label("category_id"),
                MenuCategory.name.label("category_name"),
                Menu.id.label("menu_id"),
                Menu.name.label("menu_name"),
                func.count(MenuItem.id).label("total_items"),
                func.coalesce(
                    func.sum(case((MenuItem.is_available.is_(True), 1), else_=0)), 0
                ).label("available_items"),
                func.coalesce(
                    func.sum(case((MenuItem.is_available.is_(False), 1), else_=0)), 0
                ).label("unavailable_items"),
                func.coalesce(
                    func.sum(
                        case(
                            (
                                or_(
                                    MenuItem.description.is_(None),
                                    func.length(func.trim(MenuItem.description)) == 0,
                                ),
                                1,
                            ),
                            else_=0,
                        )
                    ),
                    0,
                ).label("items_without_description"),
            )
            .join(Menu, Menu.id == MenuCategory.menu_id)
            .outerjoin(
                MenuItem,
                (MenuItem.category_id == MenuCategory.id)
                & (MenuItem.restaurant_id == restaurant_id),
            )
            .where(MenuCategory.restaurant_id == restaurant_id)
            .group_by(MenuCategory.id, MenuCategory.name, Menu.id, Menu.name)
            .order_by(func.count(MenuItem.id).desc(), MenuCategory.name.asc())
            .limit(limit)
            .offset(offset)
        )
        if menu_status is not None:
            stmt = stmt.where(Menu.status == menu_status)

        rows = (await self.db.execute(stmt)).all()
        categories = [
            {
                "category_id": r.category_id,
                "category_name": r.category_name,
                "menu_id": r.menu_id,
                "menu_name": r.menu_name,
                "total_items": int(r.total_items or 0),
                "available_items": int(r.available_items or 0),
                "unavailable_items": int(r.unavailable_items or 0),
                "items_without_description": int(r.items_without_description or 0),
            }
            for r in rows
        ]
        return categories, total_count

    async def get_extraction_analytics(
        self,
        restaurant_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        recent_limit: int = 10,
    ) -> dict[str, Any]:
        counts_stmt = select(
            func.count(MenuExtractionJob.id).label("total_jobs"),
            func.coalesce(
                func.sum(
                    case(
                        (MenuExtractionJob.status == ExtractionJobStatus.COMPLETED, 1),
                        else_=0,
                    )
                ),
                0,
            ).label("completed_jobs"),
            func.coalesce(
                func.sum(
                    case(
                        (MenuExtractionJob.status == ExtractionJobStatus.FAILED, 1),
                        else_=0,
                    )
                ),
                0,
            ).label("failed_jobs"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            MenuExtractionJob.status
                            == ExtractionJobStatus.PARTIALLY_COMPLETED,
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("partially_completed_jobs"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            MenuExtractionJob.status.in_(
                                [
                                    ExtractionJobStatus.UPLOADED,
                                    ExtractionJobStatus.QUEUED,
                                    ExtractionJobStatus.PROCESSING,
                                ]
                            ),
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("pending_jobs"),
            func.coalesce(
                func.sum(
                    case(
                        (
                            MenuExtractionJob.status
                            == ExtractionJobStatus.NEEDS_REVIEW,
                            1,
                        ),
                        else_=0,
                    )
                ),
                0,
            ).label("needs_review_jobs"),
        ).where(MenuExtractionJob.restaurant_id == restaurant_id)

        if start_date is not None:
            counts_stmt = counts_stmt.where(MenuExtractionJob.created_at >= start_date)
        if end_date is not None:
            counts_stmt = counts_stmt.where(MenuExtractionJob.created_at <= end_date)

        counts_row = (await self.db.execute(counts_stmt)).one()

        recent_stmt = (
            select(MenuExtractionJob)
            .where(MenuExtractionJob.restaurant_id == restaurant_id)
            .order_by(MenuExtractionJob.created_at.desc())
            .limit(recent_limit)
        )
        if start_date is not None:
            recent_stmt = recent_stmt.where(MenuExtractionJob.created_at >= start_date)
        if end_date is not None:
            recent_stmt = recent_stmt.where(MenuExtractionJob.created_at <= end_date)

        jobs = list((await self.db.execute(recent_stmt)).scalars().all())
        durations: list[float] = []
        recent_jobs: list[dict[str, Any]] = []
        for job in jobs:
            dur: float | None = None
            if job.started_at is not None and job.completed_at is not None:
                dur = round((job.completed_at - job.started_at).total_seconds(), 2)
                if dur >= 0:
                    durations.append(dur)
            recent_jobs.append(
                {
                    "id": job.id,
                    "status": job.status.value,
                    "target_menu_name": job.target_menu_name,
                    "page_count": job.page_count,
                    "created_at": job.created_at,
                    "started_at": job.started_at,
                    "completed_at": job.completed_at,
                    "processing_duration_seconds": dur,
                }
            )

        avg_dur = round(sum(durations) / len(durations), 2) if durations else None
        return {
            "total_jobs": int(counts_row.total_jobs or 0),
            "completed_jobs": int(counts_row.completed_jobs or 0),
            "failed_jobs": int(counts_row.failed_jobs or 0),
            "partially_completed_jobs": int(counts_row.partially_completed_jobs or 0),
            "pending_jobs": int(counts_row.pending_jobs or 0),
            "needs_review_jobs": int(counts_row.needs_review_jobs or 0),
            "average_processing_seconds": avg_dur,
            "recent_jobs": recent_jobs,
        }

    async def get_approval_analytics(
        self,
        restaurant_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        recent_limit: int = 10,
    ) -> dict[str, Any]:
        counts_stmt = select(
            func.count(ApprovalRequest.id).label("total_requests"),
            func.coalesce(
                func.sum(
                    case((ApprovalRequest.status == ApprovalStatus.PENDING, 1), else_=0)
                ),
                0,
            ).label("pending_requests"),
            func.coalesce(
                func.sum(
                    case((ApprovalRequest.status == ApprovalStatus.APPROVED, 1), else_=0)
                ),
                0,
            ).label("approved_requests"),
            func.coalesce(
                func.sum(
                    case((ApprovalRequest.status == ApprovalStatus.REJECTED, 1), else_=0)
                ),
                0,
            ).label("rejected_requests"),
            func.coalesce(
                func.sum(
                    case((ApprovalRequest.status == ApprovalStatus.EXPIRED, 1), else_=0)
                ),
                0,
            ).label("expired_requests"),
            func.coalesce(
                func.sum(
                    case((ApprovalRequest.status == ApprovalStatus.EXECUTED, 1), else_=0)
                ),
                0,
            ).label("executed_operations"),
            func.coalesce(
                func.sum(
                    case((ApprovalRequest.status == ApprovalStatus.FAILED, 1), else_=0)
                ),
                0,
            ).label("failed_executions"),
        ).where(ApprovalRequest.restaurant_id == restaurant_id)

        if start_date is not None:
            counts_stmt = counts_stmt.where(ApprovalRequest.created_at >= start_date)
        if end_date is not None:
            counts_stmt = counts_stmt.where(ApprovalRequest.created_at <= end_date)

        counts_row = (await self.db.execute(counts_stmt)).one()

        recent_stmt = (
            select(ApprovalRequest)
            .where(ApprovalRequest.restaurant_id == restaurant_id)
            .order_by(ApprovalRequest.created_at.desc())
            .limit(recent_limit)
        )
        if start_date is not None:
            recent_stmt = recent_stmt.where(ApprovalRequest.created_at >= start_date)
        if end_date is not None:
            recent_stmt = recent_stmt.where(ApprovalRequest.created_at <= end_date)

        approvals = list((await self.db.execute(recent_stmt)).scalars().all())
        recent_approvals = [
            {
                "id": a.id,
                "operation_type": a.operation_type,
                "mcp_tool_name": a.mcp_tool_name,
                "status": a.status.value,
                "risk_level": a.risk_level.value,
                "human_readable_summary": a.human_readable_summary,
                "created_at": a.created_at,
                "approved_at": a.approved_at,
                "executed_at": a.executed_at,
            }
            for a in approvals
        ]

        return {
            "total_requests": int(counts_row.total_requests or 0),
            "pending_requests": int(counts_row.pending_requests or 0),
            "approved_requests": int(counts_row.approved_requests or 0),
            "rejected_requests": int(counts_row.rejected_requests or 0),
            "expired_requests": int(counts_row.expired_requests or 0),
            "executed_operations": int(counts_row.executed_operations or 0),
            "failed_executions": int(counts_row.failed_executions or 0),
            "recent_approvals": recent_approvals,
        }

    async def get_recent_activity(
        self,
        restaurant_id: UUID,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[list[dict[str, Any]], int]:
        count_stmt = select(func.count(AuditLog.id)).where(
            AuditLog.restaurant_id == restaurant_id
        )
        if start_date is not None:
            count_stmt = count_stmt.where(AuditLog.created_at >= start_date)
        if end_date is not None:
            count_stmt = count_stmt.where(AuditLog.created_at <= end_date)
        total_count = int((await self.db.execute(count_stmt)).scalar_one() or 0)

        stmt = (
            select(AuditLog)
            .where(AuditLog.restaurant_id == restaurant_id)
            .order_by(AuditLog.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        if start_date is not None:
            stmt = stmt.where(AuditLog.created_at >= start_date)
        if end_date is not None:
            stmt = stmt.where(AuditLog.created_at <= end_date)

        logs = list((await self.db.execute(stmt)).scalars().all())
        events = [
            {
                "event_id": log.id,
                "event_type": log.action,
                "entity_type": log.entity_type,
                "entity_id": log.entity_id,
                "summary": f"{log.action} ({log.entity_type})",
                "created_at": log.created_at,
                "metadata": log.metadata_json or {},
            }
            for log in logs
        ]
        return events, total_count
