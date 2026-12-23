import uuid
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.auth.dependencies import get_current_user, require_restaurant_role
from app.database.session import get_db
from app.models.restaurant import MembershipRole, RestaurantMembership
from app.models.user import User
from app.repositories.audit_repository import AuditRepository
from app.repositories.restaurant_repository import RestaurantRepository
from app.schemas.common import PaginatedResponse
from app.schemas.restaurant import (
    RestaurantCreate,
    RestaurantOverviewResponse,
    RestaurantResponse,
    RestaurantUpdate,
)
from app.services.restaurant_service import RestaurantService

router = APIRouter(prefix="/restaurants", tags=["restaurants"])

ALL_ROLES = {MembershipRole.OWNER, MembershipRole.MANAGER, MembershipRole.STAFF}
OWNER_ONLY = {MembershipRole.OWNER}


def _service(db: AsyncSession) -> RestaurantService:
    return RestaurantService(
        db=db,
        restaurant_repo=RestaurantRepository(db),
        audit_repo=AuditRepository(db),
    )


@router.post("", response_model=RestaurantResponse, status_code=status.HTTP_201_CREATED)
async def create_restaurant(
    payload: RestaurantCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> RestaurantResponse:
    return await _service(db).create_restaurant(current_user.id, payload)


@router.get("", response_model=PaginatedResponse[RestaurantResponse])
async def list_restaurants(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> PaginatedResponse[RestaurantResponse]:
    return await _service(db).list_restaurants(
        current_user.id,
        page=page,
        page_size=page_size,
    )


@router.get("/{restaurant_id}", response_model=RestaurantResponse)
async def get_restaurant(
    restaurant_id: uuid.UUID,
    membership: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    db: AsyncSession = Depends(get_db),
) -> RestaurantResponse:
    return await _service(db).get_restaurant(restaurant_id, membership.role)


@router.get("/{restaurant_id}/overview", response_model=RestaurantOverviewResponse)
async def get_restaurant_overview(
    restaurant_id: uuid.UUID,
    membership: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    db: AsyncSession = Depends(get_db),
) -> RestaurantOverviewResponse:
    return await _service(db).get_overview(restaurant_id, membership.role)


@router.patch("/{restaurant_id}", response_model=RestaurantResponse)
async def update_restaurant(
    restaurant_id: uuid.UUID,
    payload: RestaurantUpdate,
    membership: RestaurantMembership = Depends(require_restaurant_role(OWNER_ONLY)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> RestaurantResponse:
    return await _service(db).update_restaurant(restaurant_id, current_user.id, payload)
