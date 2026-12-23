import uuid
from dataclasses import dataclass
from decimal import Decimal
from typing import Any
from fastapi import APIRouter, Depends, Header, Query
from pydantic import BaseModel, Field
from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.agent.proposals import compute_payload_hash
from app.auth.scoped_token import (
    ScopedContextClaims,
    verify_approval_grant_token,
    verify_scoped_context_token,
)
from app.core.config import Settings, get_settings
from app.core.exceptions import ForbiddenError, NotFoundError, UnauthorizedError
from app.database.base import utc_now
from app.database.session import get_db
from app.models.approval import ApprovalRequest, ApprovalStatus
from app.models.audit_log import AuditLog
from app.models.extraction import ExtractionJobStatus, MenuExtractionJob
from app.models.menu import DietaryLabel, MenuCategory, MenuItem, MenuStatus
from app.models.restaurant import MembershipRole, RestaurantMembership
from app.repositories.audit_repository import AuditRepository
from app.repositories.menu_repository import MenuRepository
from app.repositories.membership_repository import MembershipRepository
from app.repositories.restaurant_repository import RestaurantRepository
from app.repositories.user_repository import UserRepository
from app.schemas.menu import (
    CategoryCreate,
    ItemCreate,
    ItemUpdate,
    MenuCreate,
    VariantCreate,
)
from app.schemas.restaurant import RestaurantUpdate
from app.services.menu_service import MenuService
from app.services.restaurant_service import RestaurantService

router = APIRouter(prefix="/internal/mcp", tags=["internal-mcp"])

ALL_ROLES = {MembershipRole.OWNER, MembershipRole.MANAGER, MembershipRole.STAFF}
EDITOR_ROLES = {MembershipRole.OWNER, MembershipRole.MANAGER}


@dataclass(frozen=True)
class VerifiedInternalContext:
    user_id: uuid.UUID
    restaurant_id: uuid.UUID
    role: MembershipRole
    claims: ScopedContextClaims
    approval_grant_token: str | None


async def get_verified_mcp_context(
    x_dineflow_scoped_token: str | None = Header(default=None, alias="X-DineFlow-Scoped-Token"),
    x_dineflow_approval_grant: str | None = Header(default=None, alias="X-DineFlow-Approval-Grant"),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> VerifiedInternalContext:
    if not x_dineflow_scoped_token:
        raise UnauthorizedError("Missing scoped authorization token.")

    claims = verify_scoped_context_token(x_dineflow_scoped_token, settings)
    user_id = uuid.UUID(claims.sub)
    restaurant_id = uuid.UUID(claims.restaurant_id)

    user = await UserRepository(db).get_by_id(user_id)
    if user is None or not user.is_active:
        raise UnauthorizedError("Authenticated user is inactive or missing.")

    # Always revalidate live membership in PostgreSQL
    membership = await MembershipRepository(db).get_membership(user_id, restaurant_id)
    if membership is None:
        raise ForbiddenError("Restaurant membership is missing or revoked.")

    return VerifiedInternalContext(
        user_id=user_id,
        restaurant_id=restaurant_id,
        role=membership.role,
        claims=claims,
        approval_grant_token=x_dineflow_approval_grant,
    )


def _require_role(ctx: VerifiedInternalContext, allowed: set[MembershipRole]) -> None:
    if ctx.role not in allowed:
        raise ForbiddenError("Insufficient restaurant permissions for this operation.")


async def _verify_and_consume_write_grant(
    db: AsyncSession,
    settings: Settings,
    ctx: VerifiedInternalContext,
    *,
    operation: str,
    canonical_payload: dict[str, Any],
    target_entity_id: str | None = None,
) -> None:
    payload_hash = compute_payload_hash(canonical_payload)
    claims = verify_approval_grant_token(
        ctx.approval_grant_token,
        settings,
        expected_user_id=ctx.user_id,
        expected_restaurant_id=ctx.restaurant_id,
        expected_operation=operation,
        expected_entity_id=target_entity_id,
        expected_payload_hash=payload_hash,
    )
    if claims.approval_request_id:
        approval_id = uuid.UUID(claims.approval_request_id)
        approval = (
            await db.execute(
                select(ApprovalRequest).where(
                    ApprovalRequest.id == approval_id,
                    ApprovalRequest.restaurant_id == ctx.restaurant_id,
                )
            )
        ).scalar_one_or_none()
        if approval is None:
            raise ForbiddenError("Referenced approval request not found.")
        if approval.grant_consumed_at is not None or approval.status == ApprovalStatus.EXECUTED:
            raise ForbiddenError("Approval grant has already been consumed.")
        if approval.grant_jti and approval.grant_jti != claims.jti:
            raise ForbiddenError("Approval grant token mismatch.")
        approval.grant_consumed_at = utc_now()
        await db.flush()


# ---------- Restaurant Internal Endpoints (Tools 1-3) ----------
@router.get("/restaurant")
async def internal_get_restaurant(
    ctx: VerifiedInternalContext = Depends(get_verified_mcp_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    svc = RestaurantService(db, RestaurantRepository(db), AuditRepository(db))
    rest = await svc.get_restaurant(ctx.restaurant_id, ctx.role)
    return rest.model_dump(mode="json")


@router.get("/restaurants")
async def internal_list_restaurants(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=50),
    search: str | None = Query(default=None, max_length=120),
    ctx: VerifiedInternalContext = Depends(get_verified_mcp_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    svc = RestaurantService(db, RestaurantRepository(db), AuditRepository(db))
    res = await svc.list_restaurants(ctx.user_id, page=page, page_size=page_size)
    data = res.model_dump(mode="json")
    if search:
        term = search.strip().lower()
        data["items"] = [r for r in data["items"] if term in r["name"].lower()]
    return data


@router.patch("/restaurant")
async def internal_update_restaurant_details(
    payload: RestaurantUpdate,
    ctx: VerifiedInternalContext = Depends(get_verified_mcp_context),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    _require_role(ctx, {MembershipRole.OWNER})
    await _verify_and_consume_write_grant(
        db,
        settings,
        ctx,
        operation="update_restaurant_details",
        canonical_payload=payload.model_dump(exclude_none=True),
        target_entity_id=str(ctx.restaurant_id),
    )
    svc = RestaurantService(db, RestaurantRepository(db), AuditRepository(db))
    updated = await svc.update_restaurant(ctx.restaurant_id, ctx.user_id, payload)
    return updated.model_dump(mode="json")


# ---------- Menu Internal Endpoints (Tools 4-11) ----------
@router.get("/menus")
async def internal_get_existing_menu(
    menu_id: uuid.UUID | None = Query(default=None),
    include_unavailable: bool = Query(default=True),
    ctx: VerifiedInternalContext = Depends(get_verified_mcp_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    menu_repo = MenuRepository(db)
    menus, total = await menu_repo.list_menus(ctx.restaurant_id, offset=0, limit=25)
    if menu_id is not None:
        menus = [(m, c) for m, c in menus if m.id == menu_id]
        if not menus:
            raise NotFoundError("Menu not found.")

    result_menus: list[dict[str, Any]] = []
    for menu, item_count in menus:
        cats = await menu_repo.list_categories(ctx.restaurant_id, menu.id)
        items, _ = await menu_repo.list_items(
            ctx.restaurant_id,
            menu.id,
            is_available=None if include_unavailable else True,
            offset=0,
            limit=100,
        )
        items_by_cat: dict[uuid.UUID, list[dict[str, Any]]] = {}
        for item in items:
            items_by_cat.setdefault(item.category_id, []).append(
                {
                    "id": str(item.id),
                    "name": item.name,
                    "description": item.description,
                    "price": str(item.price),
                    "currency": item.currency,
                    "dietary_label": item.dietary_label.value,
                    "is_available": item.is_available,
                }
            )
        result_menus.append(
            {
                "id": str(menu.id),
                "name": menu.name,
                "status": menu.status.value,
                "currency": menu.currency,
                "item_count": item_count,
                "categories": [
                    {
                        "id": str(c.id),
                        "name": c.name,
                        "display_order": c.display_order,
                        "items": items_by_cat.get(c.id, []),
                    }
                    for c in cats
                ],
            }
        )
    return {"menus": result_menus, "total": len(result_menus)}


@router.get("/items/search")
async def internal_search_menu_items(
    query: str = Query(default="", max_length=160),
    category_id: uuid.UUID | None = Query(default=None),
    is_available: bool | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=50),
    ctx: VerifiedInternalContext = Depends(get_verified_mcp_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    stmt = select(MenuItem).where(MenuItem.restaurant_id == ctx.restaurant_id)
    if query.strip():
        stmt = stmt.where(MenuItem.name.ilike(f"%{query.strip()}%"))
    if category_id is not None:
        stmt = stmt.where(MenuItem.category_id == category_id)
    if is_available is not None:
        stmt = stmt.where(MenuItem.is_available.is_(is_available))

    total = int((await db.execute(select(func.count()).select_from(stmt.subquery()))).scalar_one())
    offset = (page - 1) * page_size
    rows = list(
        (await db.execute(stmt.order_by(MenuItem.name.asc()).offset(offset).limit(page_size)))
        .scalars()
        .all()
    )
    return {
        "items": [
            {
                "id": str(i.id),
                "menu_id": str(i.menu_id),
                "category_id": str(i.category_id),
                "name": i.name,
                "price": str(i.price),
                "currency": i.currency,
                "dietary_label": i.dietary_label.value,
                "is_available": i.is_available,
            }
            for i in rows
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.get("/categories")
async def internal_get_menu_categories(
    menu_id: uuid.UUID | None = Query(default=None),
    ctx: VerifiedInternalContext = Depends(get_verified_mcp_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    stmt = (
        select(
            MenuCategory.id,
            MenuCategory.menu_id,
            MenuCategory.name,
            MenuCategory.display_order,
            func.count(MenuItem.id).label("item_count"),
        )
        .outerjoin(MenuItem, MenuItem.category_id == MenuCategory.id)
        .where(MenuCategory.restaurant_id == ctx.restaurant_id)
        .group_by(MenuCategory.id)
        .order_by(MenuCategory.display_order.asc())
    )
    if menu_id is not None:
        stmt = stmt.where(MenuCategory.menu_id == menu_id)

    rows = (await db.execute(stmt)).all()
    return {
        "categories": [
            {
                "id": str(r.id),
                "menu_id": str(r.menu_id),
                "name": r.name,
                "display_order": r.display_order,
                "item_count": int(r.item_count),
            }
            for r in rows
        ]
    }


class DuplicateCheckRequest(BaseModel):
    candidate_names: list[str] = Field(min_length=1, max_length=100)
    menu_id: uuid.UUID | None = None


@router.post("/items/check-duplicates")
async def internal_check_duplicate_items(
    payload: DuplicateCheckRequest,
    ctx: VerifiedInternalContext = Depends(get_verified_mcp_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    _require_role(ctx, EDITOR_ROLES)
    stmt = select(MenuItem).where(MenuItem.restaurant_id == ctx.restaurant_id)
    if payload.menu_id is not None:
        stmt = stmt.where(MenuItem.menu_id == payload.menu_id)
    existing = list((await db.execute(stmt)).scalars().all())
    existing_by_norm = {i.name.strip().lower(): i for i in existing}

    matches: list[dict[str, Any]] = []
    for raw_name in payload.candidate_names:
        norm = raw_name.strip().lower()
        if norm in existing_by_norm:
            ex = existing_by_norm[norm]
            matches.append(
                {
                    "candidate": raw_name,
                    "existing_item_id": str(ex.id),
                    "existing_name": ex.name,
                    "existing_price": str(ex.price),
                    "match_type": "exact",
                }
            )
        else:
            for ex_norm, ex in existing_by_norm.items():
                if norm and (norm in ex_norm or ex_norm in norm):
                    matches.append(
                        {
                            "candidate": raw_name,
                            "existing_item_id": str(ex.id),
                            "existing_name": ex.name,
                            "existing_price": str(ex.price),
                            "match_type": "partial",
                        }
                    )
                    break
    return {"duplicates": matches, "checked_count": len(payload.candidate_names)}


class DraftItemInput(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    description: str | None = None
    price: Decimal = Field(ge=Decimal("0.00"))
    dietary_label: DietaryLabel = DietaryLabel.UNKNOWN
    variants: list[VariantCreate] = Field(default_factory=list)


class DraftCategoryInput(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    items: list[DraftItemInput] = Field(default_factory=list)


class CreateMenuDraftRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    description: str | None = None
    currency: str = Field(default="USD", min_length=3, max_length=3)
    categories: list[DraftCategoryInput] = Field(min_length=1)


@router.post("/menus/draft")
async def internal_create_menu_draft(
    payload: CreateMenuDraftRequest,
    ctx: VerifiedInternalContext = Depends(get_verified_mcp_context),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    _require_role(ctx, EDITOR_ROLES)
    await _verify_and_consume_write_grant(
        db,
        settings,
        ctx,
        operation="create_menu_draft",
        canonical_payload=payload.model_dump(mode="json"),
    )
    svc = MenuService(db, MenuRepository(db), AuditRepository(db))
    menu = await svc.create_menu(
        ctx.restaurant_id,
        ctx.user_id,
        MenuCreate(name=payload.name, description=payload.description, currency=payload.currency),
    )
    items_created = 0
    for c_idx, c in enumerate(payload.categories):
        cat = await svc.create_category(
            ctx.restaurant_id,
            menu.id,
            ctx.user_id,
            CategoryCreate(name=c.name, display_order=c_idx),
        )
        for i_idx, item in enumerate(c.items):
            created_item = await svc.create_item(
                ctx.restaurant_id,
                menu.id,
                ctx.user_id,
                ItemCreate(
                    category_id=cat.id,
                    name=item.name,
                    description=item.description,
                    price=item.price,
                    dietary_label=item.dietary_label,
                    display_order=i_idx,
                ),
            )
            items_created += 1
            for var in item.variants:
                await svc.create_variant(
                    ctx.restaurant_id, menu.id, created_item.id, ctx.user_id, var
                )
    return {
        "menu_id": str(menu.id),
        "name": menu.name,
        "status": MenuStatus.DRAFT.value,
        "categories_created": len(payload.categories),
        "items_created": items_created,
    }


@router.patch("/items/{item_id}")
async def internal_update_menu_item(
    item_id: uuid.UUID,
    payload: ItemUpdate,
    ctx: VerifiedInternalContext = Depends(get_verified_mcp_context),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    _require_role(ctx, EDITOR_ROLES)
    await _verify_and_consume_write_grant(
        db,
        settings,
        ctx,
        operation="update_menu_item",
        canonical_payload={"item_id": str(item_id), **payload.model_dump(mode="json", exclude_none=True)},
        target_entity_id=str(item_id),
    )
    item = (
        await db.execute(
            select(MenuItem).where(
                MenuItem.id == item_id,
                MenuItem.restaurant_id == ctx.restaurant_id,
            )
        )
    ).scalar_one_or_none()
    if item is None:
        raise NotFoundError("Menu item not found.")

    svc = MenuService(db, MenuRepository(db), AuditRepository(db))
    updated = await svc.update_item(ctx.restaurant_id, item.menu_id, item_id, ctx.user_id, payload)
    return updated.model_dump(mode="json")


@router.get("/items/{item_id}")
async def internal_get_menu_item_details(
    item_id: uuid.UUID,
    ctx: VerifiedInternalContext = Depends(get_verified_mcp_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    row = (
        await db.execute(
            select(MenuItem).where(
                MenuItem.id == item_id,
                MenuItem.restaurant_id == ctx.restaurant_id,
            )
        )
    ).scalar_one_or_none()
    if row is None:
        raise NotFoundError("Menu item not found.")
    svc = MenuService(db, MenuRepository(db), AuditRepository(db))
    item = await svc.get_item(ctx.restaurant_id, row.menu_id, item_id)
    return item.model_dump(mode="json")


@router.get("/menus/summary")
async def internal_get_menu_summary(
    menu_id: uuid.UUID | None = Query(default=None),
    ctx: VerifiedInternalContext = Depends(get_verified_mcp_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    item_stmt = select(MenuItem).where(MenuItem.restaurant_id == ctx.restaurant_id)
    cat_stmt = select(func.count(MenuCategory.id)).where(
        MenuCategory.restaurant_id == ctx.restaurant_id
    )
    if menu_id is not None:
        item_stmt = item_stmt.where(MenuItem.menu_id == menu_id)
        cat_stmt = cat_stmt.where(MenuCategory.menu_id == menu_id)

    items = list((await db.execute(item_stmt)).scalars().all())
    cat_count = int((await db.execute(cat_stmt)).scalar_one())
    available = sum(1 for i in items if i.is_available)
    missing_desc = sum(1 for i in items if not i.description)
    return {
        "total_categories": cat_count,
        "total_items": len(items),
        "available_items": available,
        "unavailable_items": len(items) - available,
        "missing_description_count": missing_desc,
    }


# ---------- Analytics Internal Endpoints (Tools 12-15) ----------
@router.get("/analytics/restaurant")
async def internal_get_restaurant_analytics(
    ctx: VerifiedInternalContext = Depends(get_verified_mcp_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    from app.services.analytics_service import AnalyticsService

    service = AnalyticsService(db=db)
    overview = await service.get_overview(
        restaurant_id=ctx.restaurant_id,
        user_id=ctx.user_id,
        bypass_cache=True,
    )
    _, _, _, _, recent = await RestaurantRepository(db).get_overview_counts(ctx.restaurant_id)
    return {
        "total_menus": overview.total_menus,
        "total_categories": overview.total_categories,
        "total_items": overview.total_items,
        "available_items": overview.available_items,
        "unavailable_items": overview.unavailable_items,
        "pending_extraction_jobs": overview.jobs_requiring_review,
        "recent_items": [
            {"id": str(i.id), "name": i.name, "price": str(i.price), "currency": i.currency}
            for i in recent
        ],
    }


@router.get("/analytics/categories")
async def internal_get_category_summary(
    menu_id: uuid.UUID | None = Query(default=None),
    ctx: VerifiedInternalContext = Depends(get_verified_mcp_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    from app.services.analytics_service import AnalyticsService

    service = AnalyticsService(db=db)
    cat_resp = await service.get_categories_analytics(
        restaurant_id=ctx.restaurant_id,
        limit=100,
        offset=0,
        bypass_cache=True,
    )
    summaries = [
        {
            "category_id": str(c.category_id),
            "category_name": c.category_name,
            "item_count": c.total_items,
            "available_count": c.available_items,
            "unavailable_count": c.unavailable_items,
        }
        for c in cat_resp.categories
        if menu_id is None or c.menu_id == menu_id
    ]
    return {"categories": summaries}


@router.get("/analytics/menu-stats")
async def internal_get_menu_statistics(
    menu_id: uuid.UUID | None = Query(default=None),
    ctx: VerifiedInternalContext = Depends(get_verified_mcp_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    from app.repositories.analytics_repository import AnalyticsRepository

    repo = AnalyticsRepository(db)
    if menu_id is None:
        item_counts = await repo.get_item_counts(ctx.restaurant_id)
        price_summaries = await repo.get_price_summaries_by_currency(ctx.restaurant_id)
        primary = price_summaries[0] if price_summaries else None
        return {
            "total_items": item_counts["total_items"],
            "available_items": item_counts["available_items"],
            "unavailable_items": item_counts["unavailable_items"],
            "min_price": f"{primary['min_price']:.2f}" if primary and primary["min_price"] is not None else None,
            "max_price": f"{primary['max_price']:.2f}" if primary and primary["max_price"] is not None else None,
            "avg_price": f"{primary['avg_price']:.2f}" if primary and primary["avg_price"] is not None else None,
        }

    stmt = (
        select(
            func.count(MenuItem.id).label("total_items"),
            func.coalesce(func.sum(case((MenuItem.is_available.is_(True), 1), else_=0)), 0).label("available_items"),
            func.min(MenuItem.price).label("min_price"),
            func.max(MenuItem.price).label("max_price"),
            func.avg(MenuItem.price).label("avg_price"),
        )
        .where(MenuItem.restaurant_id == ctx.restaurant_id, MenuItem.menu_id == menu_id)
    )
    row = (await db.execute(stmt)).one()
    total = int(row.total_items or 0)
    avail = int(row.available_items or 0)
    return {
        "total_items": total,
        "available_items": avail,
        "unavailable_items": max(0, total - avail),
        "min_price": f"{float(row.min_price):.2f}" if row.min_price is not None else None,
        "max_price": f"{float(row.max_price):.2f}" if row.max_price is not None else None,
        "avg_price": f"{float(row.avg_price):.2f}" if row.avg_price is not None else None,
    }


@router.get("/analytics/activity")
async def internal_get_recent_menu_activity(
    limit: int = Query(default=15, ge=1, le=50),
    ctx: VerifiedInternalContext = Depends(get_verified_mcp_context),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    from app.services.analytics_service import AnalyticsService

    service = AnalyticsService(db=db)
    activity = await service.get_activity_analytics(
        restaurant_id=ctx.restaurant_id,
        limit=limit,
        offset=0,
        bypass_cache=True,
    )
    return {
        "events": [
            {
                "id": str(ev.event_id),
                "action": ev.event_type,
                "entity_type": ev.entity_type,
                "entity_id": str(ev.entity_id) if ev.entity_id else None,
                "created_at": ev.created_at.isoformat(),
            }
            for ev in activity.events
        ]
    }
