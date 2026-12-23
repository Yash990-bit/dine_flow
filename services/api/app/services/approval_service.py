import math
import uuid
from datetime import datetime, timezone
from langgraph.types import Command
from sqlalchemy.ext.asyncio import AsyncSession
from app.cache.invalidation import invalidate_restaurant_analytics
from app.agent.checkpointer import open_checkpointer
from app.agent.graph import build_restaurant_agent_graph
from app.agent.mcp_client import DineFlowMCPClient
from app.agent.nodes import RestaurantAgentNodes
from app.ai.providers.groq_provider import GroqProvider
from app.core.config import Settings
from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.database.base import utc_now
from app.models.agent import AgentExecutionStatus
from app.models.approval import (
    ApprovalRequest,
    ApprovalStatus,
    assert_valid_approval_transition,
)
from app.models.restaurant import MembershipRole
from app.repositories.agent_repository import AgentRepository
from app.repositories.approval_repository import ApprovalRepository
from app.repositories.audit_repository import AuditRepository
from app.repositories.membership_repository import MembershipRepository
from app.schemas.approval import (
    ApprovalDecisionRequest,
    ApprovalDecisionResponse,
    ApprovalRequestResponse,
)
from app.schemas.common import PaginatedResponse, PaginationMeta


class ApprovalService:
    def __init__(
        self,
        db: AsyncSession,
        settings: Settings,
        approval_repo: ApprovalRepository,
        agent_repo: AgentRepository,
        membership_repo: MembershipRepository,
        audit_repo: AuditRepository,
    ) -> None:
        self.db = db
        self.settings = settings
        self.approval_repo = approval_repo
        self.agent_repo = agent_repo
        self.membership_repo = membership_repo
        self.audit_repo = audit_repo

    async def list_approvals(
        self,
        restaurant_id: uuid.UUID,
        *,
        status: ApprovalStatus | None = None,
        page: int = 1,
        page_size: int = 25,
    ) -> PaginatedResponse[ApprovalRequestResponse]:
        offset = (page - 1) * page_size
        rows, total = await self.approval_repo.list_for_restaurant(
            restaurant_id, status=status, offset=offset, limit=page_size
        )
        total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
        return PaginatedResponse(
            items=[ApprovalRequestResponse.model_validate(r) for r in rows],
            meta=PaginationMeta(
                page=page,
                page_size=page_size,
                total=total,
                total_pages=total_pages,
            ),
        )

    async def get_approval(
        self,
        restaurant_id: uuid.UUID,
        approval_id: uuid.UUID,
    ) -> ApprovalRequestResponse:
        approval = await self.approval_repo.get_by_id(restaurant_id, approval_id)
        if approval is None:
            raise NotFoundError("Approval request not found.")
        return ApprovalRequestResponse.model_validate(approval)

    async def decide_and_resume(
        self,
        restaurant_id: uuid.UUID,
        approval_id: uuid.UUID,
        decider_user_id: uuid.UUID,
        payload: ApprovalDecisionRequest,
        *,
        checkpointer: object | None = None,
        mcp_client: DineFlowMCPClient | None = None,
    ) -> ApprovalDecisionResponse:
        # Revalidate decider's live membership and role
        membership = await self.membership_repo.get_membership(decider_user_id, restaurant_id)
        if membership is None or membership.role not in (MembershipRole.OWNER, MembershipRole.MANAGER):
            raise ForbiddenError("Only restaurant OWNERs or MANAGERs can approve or reject requests.")

        approval = await self.approval_repo.get_by_id(restaurant_id, approval_id)
        if approval is None:
            raise NotFoundError("Approval request not found.")

        if approval.required_permission == "OWNER" and membership.role != MembershipRole.OWNER:
            raise ForbiddenError("This operation requires OWNER permission to approve.")

        now = utc_now()
        exp = approval.approval_expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if approval.status == ApprovalStatus.PENDING and now > exp:
            approval.status = ApprovalStatus.EXPIRED
            await self.audit_repo.create_log(
                actor_user_id=decider_user_id,
                restaurant_id=restaurant_id,
                action="approval.expired",
                entity_type="approval_request",
                entity_id=approval.id,
            )
            await self.db.commit()
            raise ConflictError("Approval request has expired.")

        target_status = (
            ApprovalStatus.APPROVED
            if payload.decision == "approve"
            else ApprovalStatus.REJECTED
        )
        assert_valid_approval_transition(approval.status, target_status)

        approval.status = target_status
        approval.approved_by_user_id = decider_user_id
        approval.decision_at = now
        if target_status == ApprovalStatus.REJECTED:
            approval.rejection_reason = payload.reason

        await self.audit_repo.create_log(
            actor_user_id=decider_user_id,
            restaurant_id=restaurant_id,
            action="approval.approved" if target_status == ApprovalStatus.APPROVED else "approval.rejected",
            entity_type="approval_request",
            entity_id=approval.id,
            metadata={"reason": payload.reason} if payload.reason else {},
        )
        await self.db.commit()
        await invalidate_restaurant_analytics(
            restaurant_id, sections=["overview", "approvals", "activity"]
        )
        conv = await self.agent_repo.get_conversation(
            restaurant_id, approval.requester_user_id, approval.conversation_id
        )
        execution = await self.agent_repo.get_execution(restaurant_id, approval.execution_id)

        nodes = RestaurantAgentNodes(
            self.db,
            GroqProvider(self.settings),
            mcp_client=mcp_client,
        )
        resume_payload = {"approval_request_id": str(approval.id)}

        if conv is not None:
            if checkpointer is not None:
                graph = build_restaurant_agent_graph(nodes, checkpointer=checkpointer)
                final_state = await graph.ainvoke(
                    Command(resume=resume_payload),
                    config={"configurable": {"thread_id": conv.thread_id}},
                )
            else:
                async with open_checkpointer(self.settings) as cp:
                    graph = build_restaurant_agent_graph(nodes, checkpointer=cp)
                    final_state = await graph.ainvoke(
                        Command(resume=resume_payload),
                        config={"configurable": {"thread_id": conv.thread_id}},
                    )
        else:
            final_state = {"execution_status": "FAILED", "response": "Conversation missing."}

        if execution is not None:
            status_str = final_state.get("execution_status", "COMPLETED")
            if status_str == "REJECTED":
                execution.status = AgentExecutionStatus.REJECTED
            elif status_str == "FAILED":
                execution.status = AgentExecutionStatus.FAILED
            else:
                execution.status = AgentExecutionStatus.COMPLETED
            execution.tool_calls_summary = final_state.get("tool_results", [])
            execution.final_summary = final_state.get("response", "")
            execution.completed_at = datetime.now(timezone.utc)
            await self.db.commit()
            await invalidate_restaurant_analytics(restaurant_id)

        refreshed = await self.approval_repo.get_by_id(restaurant_id, approval_id)
        return ApprovalDecisionResponse(
            approval=ApprovalRequestResponse.model_validate(refreshed),
            execution_status=final_state.get("execution_status", "COMPLETED"),
            reply=final_state.get("response", ""),
        )
