import uuid
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.ai.providers.groq_provider import GroqProvider
from app.auth.dependencies import get_current_user, require_restaurant_role
from app.core.config import Settings, get_settings
from app.database.session import get_db
from app.models.restaurant import MembershipRole, RestaurantMembership
from app.models.user import User
from app.repositories.agent_repository import AgentRepository
from app.repositories.audit_repository import AuditRepository
from app.schemas.agent import (
    AgentConversationDetailResponse,
    AgentConversationResponse,
    AssistantChatRequest,
    AssistantChatResponse,
)
from app.schemas.common import PaginatedResponse
from app.services.agent_service import AgentService

router = APIRouter(
    prefix="/restaurants/{restaurant_id}/assistant",
    tags=["assistant"],
)

ALL_ROLES = {MembershipRole.OWNER, MembershipRole.MANAGER, MembershipRole.STAFF}


def _service(db: AsyncSession, settings: Settings) -> AgentService:
    return AgentService(
        db=db,
        groq_provider=GroqProvider(settings),
        agent_repo=AgentRepository(db),
        audit_repo=AuditRepository(db),
        settings=settings,
    )


@router.post("/chat", response_model=AssistantChatResponse)
async def assistant_chat(
    restaurant_id: uuid.UUID,
    payload: AssistantChatRequest,
    _: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AssistantChatResponse:
    return await _service(db, settings).run_chat(
        restaurant_id, current_user.id, payload
    )


@router.get("/conversations", response_model=PaginatedResponse[AgentConversationResponse])
async def list_conversations(
    restaurant_id: uuid.UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    _: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> PaginatedResponse[AgentConversationResponse]:
    return await _service(db, settings).list_conversations(
        restaurant_id, current_user.id, page=page, page_size=page_size
    )


@router.get(
    "/conversations/{conversation_id}",
    response_model=AgentConversationDetailResponse,
)
async def get_conversation_detail(
    restaurant_id: uuid.UUID,
    conversation_id: uuid.UUID,
    _: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AgentConversationDetailResponse:
    return await _service(db, settings).get_conversation_detail(
        restaurant_id, current_user.id, conversation_id
    )
