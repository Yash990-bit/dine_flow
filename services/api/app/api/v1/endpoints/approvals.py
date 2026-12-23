import uuid
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.auth.dependencies import get_current_user, require_restaurant_role
from app.core.config import Settings, get_settings
from app.database.session import get_db
from app.models.approval import ApprovalStatus
from app.models.restaurant import MembershipRole, RestaurantMembership
from app.models.user import User
from app.repositories.agent_repository import AgentRepository
from app.repositories.approval_repository import ApprovalRepository
from app.repositories.audit_repository import AuditRepository
from app.repositories.membership_repository import MembershipRepository
from app.schemas.approval import (
    ApprovalDecisionRequest,
    ApprovalDecisionResponse,
    ApprovalRequestResponse,
)
from app.schemas.common import PaginatedResponse
from app.services.approval_service import ApprovalService

router = APIRouter(
    prefix="/restaurants/{restaurant_id}/approvals",
    tags=["approvals"],
)

ALL_ROLES = {MembershipRole.OWNER, MembershipRole.MANAGER, MembershipRole.STAFF}
APPROVER_ROLES = {MembershipRole.OWNER, MembershipRole.MANAGER}


def _service(db: AsyncSession, settings: Settings) -> ApprovalService:
    return ApprovalService(
        db=db,
        settings=settings,
        approval_repo=ApprovalRepository(db),
        agent_repo=AgentRepository(db),
        membership_repo=MembershipRepository(db),
        audit_repo=AuditRepository(db),
    )


@router.get("", response_model=PaginatedResponse[ApprovalRequestResponse])
async def list_approvals(
    restaurant_id: uuid.UUID,
    status_filter: ApprovalStatus | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    _: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> PaginatedResponse[ApprovalRequestResponse]:
    return await _service(db, settings).list_approvals(
        restaurant_id, status=status_filter, page=page, page_size=page_size
    )


@router.get("/{approval_id}", response_model=ApprovalRequestResponse)
async def get_approval(
    restaurant_id: uuid.UUID,
    approval_id: uuid.UUID,
    _: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> ApprovalRequestResponse:
    return await _service(db, settings).get_approval(restaurant_id, approval_id)


@router.post("/{approval_id}/decision", response_model=ApprovalDecisionResponse)
async def decide_approval(
    restaurant_id: uuid.UUID,
    approval_id: uuid.UUID,
    payload: ApprovalDecisionRequest,
    _: RestaurantMembership = Depends(require_restaurant_role(APPROVER_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> ApprovalDecisionResponse:
    return await _service(db, settings).decide_and_resume(
        restaurant_id, approval_id, current_user.id, payload
    )
