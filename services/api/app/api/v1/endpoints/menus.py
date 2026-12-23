import uuid
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.auth.dependencies import get_current_user, require_restaurant_role
from app.database.session import get_db
from app.models.menu import MenuStatus
from app.models.restaurant import MembershipRole, RestaurantMembership
from app.models.user import User
from app.repositories.audit_repository import AuditRepository
from app.repositories.menu_repository import MenuRepository
from app.schemas.common import PaginatedResponse
from app.schemas.menu import (
    CategoryCreate,
    CategoryReorderRequest,
    CategoryResponse,
    CategoryUpdate,
    ItemAvailabilityUpdate,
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
from app.services.menu_service import MenuService

router = APIRouter(prefix="/restaurants/{restaurant_id}/menus", tags=["menus"])

ALL_ROLES = {MembershipRole.OWNER, MembershipRole.MANAGER, MembershipRole.STAFF}
EDITOR_ROLES = {MembershipRole.OWNER, MembershipRole.MANAGER}


def _service(db: AsyncSession) -> MenuService:
    return MenuService(
        db=db,
        menu_repo=MenuRepository(db),
        audit_repo=AuditRepository(db),
    )


# ---------- Menus ----------
@router.post("", response_model=MenuResponse, status_code=status.HTTP_201_CREATED)
async def create_menu(
    restaurant_id: uuid.UUID,
    payload: MenuCreate,
    _: RestaurantMembership = Depends(require_restaurant_role(EDITOR_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> MenuResponse:
    return await _service(db).create_menu(restaurant_id, current_user.id, payload)


@router.get("", response_model=PaginatedResponse[MenuResponse])
async def list_menus(
    restaurant_id: uuid.UUID,
    search: str | None = Query(default=None, max_length=120),
    status_filter: MenuStatus | None = Query(default=None, alias="status"),
    sort_by: str = Query(default="updated_at", pattern=r"^(name|updated_at)$"),
    sort_dir: str = Query(default="desc", pattern=r"^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    _: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    db: AsyncSession = Depends(get_db),
) -> PaginatedResponse[MenuResponse]:
    return await _service(db).list_menus(
        restaurant_id,
        search=search,
        status=status_filter,
        sort_by=sort_by,
        sort_dir=sort_dir,
        page=page,
        page_size=page_size,
    )


@router.get("/{menu_id}", response_model=MenuResponse)
async def get_menu(
    restaurant_id: uuid.UUID,
    menu_id: uuid.UUID,
    _: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    db: AsyncSession = Depends(get_db),
) -> MenuResponse:
    return await _service(db).get_menu(restaurant_id, menu_id)


@router.patch("/{menu_id}", response_model=MenuResponse)
async def update_menu(
    restaurant_id: uuid.UUID,
    menu_id: uuid.UUID,
    payload: MenuUpdate,
    _: RestaurantMembership = Depends(require_restaurant_role(EDITOR_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> MenuResponse:
    return await _service(db).update_menu(restaurant_id, menu_id, current_user.id, payload)


@router.delete("/{menu_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_menu(
    restaurant_id: uuid.UUID,
    menu_id: uuid.UUID,
    _: RestaurantMembership = Depends(require_restaurant_role(EDITOR_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    await _service(db).archive_menu(restaurant_id, menu_id, current_user.id)


# ---------- Categories ----------
@router.post("/{menu_id}/categories", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
async def create_category(
    restaurant_id: uuid.UUID,
    menu_id: uuid.UUID,
    payload: CategoryCreate,
    _: RestaurantMembership = Depends(require_restaurant_role(EDITOR_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CategoryResponse:
    return await _service(db).create_category(restaurant_id, menu_id, current_user.id, payload)


@router.get("/{menu_id}/categories", response_model=list[CategoryResponse])
async def list_categories(
    restaurant_id: uuid.UUID,
    menu_id: uuid.UUID,
    search: str | None = Query(default=None, max_length=120),
    _: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    db: AsyncSession = Depends(get_db),
) -> list[CategoryResponse]:
    return await _service(db).list_categories(restaurant_id, menu_id, search=search)


@router.put("/{menu_id}/categories/reorder", response_model=list[CategoryResponse])
async def reorder_categories(
    restaurant_id: uuid.UUID,
    menu_id: uuid.UUID,
    payload: CategoryReorderRequest,
    _: RestaurantMembership = Depends(require_restaurant_role(EDITOR_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[CategoryResponse]:
    return await _service(db).reorder_categories(restaurant_id, menu_id, current_user.id, payload)


@router.patch("/{menu_id}/categories/{category_id}", response_model=CategoryResponse)
async def update_category(
    restaurant_id: uuid.UUID,
    menu_id: uuid.UUID,
    category_id: uuid.UUID,
    payload: CategoryUpdate,
    _: RestaurantMembership = Depends(require_restaurant_role(EDITOR_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> CategoryResponse:
    return await _service(db).update_category(
        restaurant_id, menu_id, category_id, current_user.id, payload
    )


@router.delete("/{menu_id}/categories/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_category(
    restaurant_id: uuid.UUID,
    menu_id: uuid.UUID,
    category_id: uuid.UUID,
    _: RestaurantMembership = Depends(require_restaurant_role(EDITOR_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    await _service(db).delete_category(restaurant_id, menu_id, category_id, current_user.id)


# ---------- Items ----------
@router.post("/{menu_id}/items", response_model=ItemResponse, status_code=status.HTTP_201_CREATED)
async def create_item(
    restaurant_id: uuid.UUID,
    menu_id: uuid.UUID,
    payload: ItemCreate,
    _: RestaurantMembership = Depends(require_restaurant_role(EDITOR_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ItemResponse:
    return await _service(db).create_item(restaurant_id, menu_id, current_user.id, payload)


@router.get("/{menu_id}/items", response_model=PaginatedResponse[ItemResponse])
async def list_items(
    restaurant_id: uuid.UUID,
    menu_id: uuid.UUID,
    search: str | None = Query(default=None, max_length=160),
    category_id: uuid.UUID | None = Query(default=None),
    is_available: bool | None = Query(default=None),
    sort_by: str = Query(default="display_order", pattern=r"^(name|price|updated_at|display_order)$"),
    sort_dir: str = Query(default="asc", pattern=r"^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    _: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    db: AsyncSession = Depends(get_db),
) -> PaginatedResponse[ItemResponse]:
    return await _service(db).list_items(
        restaurant_id,
        menu_id,
        search=search,
        category_id=category_id,
        is_available=is_available,
        sort_by=sort_by,
        sort_dir=sort_dir,
        page=page,
        page_size=page_size,
    )


@router.get("/{menu_id}/items/{item_id}", response_model=ItemResponse)
async def get_item(
    restaurant_id: uuid.UUID,
    menu_id: uuid.UUID,
    item_id: uuid.UUID,
    _: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    db: AsyncSession = Depends(get_db),
) -> ItemResponse:
    return await _service(db).get_item(restaurant_id, menu_id, item_id)


@router.patch("/{menu_id}/items/{item_id}", response_model=ItemResponse)
async def update_item(
    restaurant_id: uuid.UUID,
    menu_id: uuid.UUID,
    item_id: uuid.UUID,
    payload: ItemUpdate,
    _: RestaurantMembership = Depends(require_restaurant_role(EDITOR_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ItemResponse:
    return await _service(db).update_item(
        restaurant_id, menu_id, item_id, current_user.id, payload
    )


@router.patch("/{menu_id}/items/{item_id}/availability", response_model=ItemResponse)
async def update_item_availability(
    restaurant_id: uuid.UUID,
    menu_id: uuid.UUID,
    item_id: uuid.UUID,
    payload: ItemAvailabilityUpdate,
    _: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ItemResponse:
    return await _service(db).set_item_availability(
        restaurant_id, menu_id, item_id, current_user.id, payload.is_available
    )


@router.delete("/{menu_id}/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_item(
    restaurant_id: uuid.UUID,
    menu_id: uuid.UUID,
    item_id: uuid.UUID,
    _: RestaurantMembership = Depends(require_restaurant_role(EDITOR_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    await _service(db).delete_item(restaurant_id, menu_id, item_id, current_user.id)


# ---------- Variants ----------
@router.post(
    "/{menu_id}/items/{item_id}/variants",
    response_model=VariantResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_variant(
    restaurant_id: uuid.UUID,
    menu_id: uuid.UUID,
    item_id: uuid.UUID,
    payload: VariantCreate,
    _: RestaurantMembership = Depends(require_restaurant_role(EDITOR_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> VariantResponse:
    return await _service(db).create_variant(
        restaurant_id, menu_id, item_id, current_user.id, payload
    )


@router.patch("/{menu_id}/items/{item_id}/variants/{variant_id}", response_model=VariantResponse)
async def update_variant(
    restaurant_id: uuid.UUID,
    menu_id: uuid.UUID,
    item_id: uuid.UUID,
    variant_id: uuid.UUID,
    payload: VariantUpdate,
    _: RestaurantMembership = Depends(require_restaurant_role(EDITOR_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> VariantResponse:
    return await _service(db).update_variant(
        restaurant_id, menu_id, item_id, variant_id, current_user.id, payload
    )


@router.delete(
    "/{menu_id}/items/{item_id}/variants/{variant_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_variant(
    restaurant_id: uuid.UUID,
    menu_id: uuid.UUID,
    item_id: uuid.UUID,
    variant_id: uuid.UUID,
    _: RestaurantMembership = Depends(require_restaurant_role(EDITOR_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    await _service(db).delete_variant(
        restaurant_id, menu_id, item_id, variant_id, current_user.id
    )
