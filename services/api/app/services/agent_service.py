import math
import uuid
from datetime import datetime, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from app.agent.checkpointer import open_checkpointer
from app.agent.graph import build_restaurant_agent_graph
from app.agent.mcp_client import DineFlowMCPClient
from app.agent.nodes import RestaurantAgentNodes
from app.agent.state import AgentState
from app.ai.providers.groq_provider import GroqProvider
from app.auth.scoped_token import issue_scoped_context_token
from app.core.config import Settings, get_settings
from app.core.exceptions import ForbiddenError, NotFoundError
from app.models.agent import (
    AgentConversation,
    AgentExecution,
    AgentExecutionStatus,
)
from app.repositories.agent_repository import AgentRepository
from app.repositories.audit_repository import AuditRepository
from app.repositories.membership_repository import MembershipRepository
from app.schemas.agent import (
    AgentConversationDetailResponse,
    AgentConversationResponse,
    AgentExecutionResponse,
    AssistantChatRequest,
    AssistantChatResponse,
)
from app.schemas.common import PaginatedResponse, PaginationMeta


class AgentService:
    def __init__(
        self,
        db: AsyncSession,
        groq_provider: GroqProvider,
        agent_repo: AgentRepository,
        audit_repo: AuditRepository,
        settings: Settings | None = None,
    ) -> None:
        self.db = db
        self.groq_provider = groq_provider
        self.agent_repo = agent_repo
        self.audit_repo = audit_repo
        self.settings = settings or get_settings()

    async def run_chat(
        self,
        restaurant_id: uuid.UUID,
        user_id: uuid.UUID,
        payload: AssistantChatRequest,
        *,
        checkpointer: object | None = None,
        mcp_client: DineFlowMCPClient | None = None,
        use_mcp: bool = True,
    ) -> AssistantChatResponse:
        membership = await MembershipRepository(self.db).get_membership(user_id, restaurant_id)
        if membership is None:
            raise ForbiddenError("Insufficient permissions for this restaurant.")
        conversation: AgentConversation | None = None
        if payload.conversation_id is not None:
            conversation = await self.agent_repo.get_conversation(
                restaurant_id, user_id, payload.conversation_id
            )
            if conversation is None:
                raise NotFoundError("Conversation not found.")
        else:
            title = payload.message.strip()[:120] or "New Conversation"
            conversation = AgentConversation(
                restaurant_id=restaurant_id,
                user_id=user_id,
                title=title,
                thread_id=f"rest-{restaurant_id}-conv-{uuid.uuid4().hex}",
            )
            self.db.add(conversation)
            await self.db.flush()

        execution = AgentExecution(
            restaurant_id=restaurant_id,
            conversation_id=conversation.id,
            user_id=user_id,
            status=AgentExecutionStatus.RUNNING,
            user_message=payload.message.strip(),
        )
        self.db.add(execution)
        await self.db.flush()

        active_mcp_client = mcp_client
        if active_mcp_client is None and use_mcp:
            scoped_token = issue_scoped_context_token(
                self.settings,
                user_id=user_id,
                restaurant_id=restaurant_id,
                role=membership.role,
                conversation_id=str(conversation.id),
                execution_id=str(execution.id),
                request_id=str(execution.id),
            )
            active_mcp_client = DineFlowMCPClient(self.settings, scoped_token)

        nodes = RestaurantAgentNodes(self.db, self.groq_provider, mcp_client=active_mcp_client)

        initial_state: AgentState = {
            "user_id": str(user_id),
            "restaurant_id": str(restaurant_id),
            "conversation_id": str(conversation.id),
            "request_id": str(execution.id),
            "user_message": payload.message.strip(),
            "conversation_messages": [{"role": "user", "content": payload.message.strip()}],
            "detected_intent": None,
            "intent_confidence": None,
            "authenticated_context": {},
            "restaurant_context": {},
            "extraction_job_id": str(payload.extraction_job_id) if payload.extraction_job_id else None,
            "extraction_results": None,
            "existing_menu_items": [],
            "duplicate_candidates": [],
            "category_suggestions": [],
            "retrieved_data": {},
            "tool_results": [],
            "action_proposal": None,
            "approval_request_id": None,
            "approval_status": None,
            "execution_results": None,
            "execution_status": "RUNNING",
            "validation_errors": [],
            "response": "",
            "token_usage": {},
            "error_metadata": None,
        }

        if checkpointer is not None:
            graph = build_restaurant_agent_graph(nodes, checkpointer=checkpointer)
            final_state = await graph.ainvoke(
                initial_state,
                config={"configurable": {"thread_id": conversation.thread_id}},
            )
        else:
            async with open_checkpointer(self.settings) as cp:
                graph = build_restaurant_agent_graph(nodes, checkpointer=cp)
                final_state = await graph.ainvoke(
                    initial_state,
                    config={"configurable": {"thread_id": conversation.thread_id}},
                )

        interrupts = final_state.get("__interrupt__")
        pending_approval: dict | None = None
        approval_req_id: uuid.UUID | None = None

        if interrupts:
            first_int = interrupts[0]
            pending_approval = getattr(first_int, "value", first_int)
            if isinstance(pending_approval, dict) and pending_approval.get("approval_request_id"):
                approval_req_id = uuid.UUID(str(pending_approval["approval_request_id"]))
            execution.status = AgentExecutionStatus.AWAITING_APPROVAL
            reply_text = (
                f"Approval required: {pending_approval.get('summary', 'Proposed operation is awaiting human review.')}"
                if isinstance(pending_approval, dict)
                else "Approval required before executing this change."
            )
        else:
            status_str = final_state.get("execution_status", "COMPLETED")
            if status_str == "FAILED":
                execution.status = AgentExecutionStatus.FAILED
            elif status_str == "REJECTED":
                execution.status = AgentExecutionStatus.REJECTED
            else:
                execution.status = AgentExecutionStatus.COMPLETED
            reply_text = final_state.get("response", "")
            execution.completed_at = datetime.now(timezone.utc)

        execution.intent = final_state.get("detected_intent")
        execution.tool_calls_summary = final_state.get("tool_results", [])
        execution.token_usage = final_state.get("token_usage", {})
        execution.final_summary = reply_text
        err_meta = final_state.get("error_metadata")
        execution.error_code = err_meta.get("code") if err_meta else None

        await self.audit_repo.create_log(
            actor_user_id=user_id,
            restaurant_id=restaurant_id,
            action="agent.execution_paused" if interrupts else "agent.execution_completed",
            entity_type="agent_execution",
            entity_id=execution.id,
            metadata={"intent": execution.intent, "status": execution.status.value},
        )
        await self.db.commit()
        await self.db.refresh(execution)

        retrieved = final_state.get("retrieved_data") or {}
        return AssistantChatResponse(
            conversation_id=conversation.id,
            thread_id=conversation.thread_id,
            execution=AgentExecutionResponse.model_validate(execution),
            reply=reply_text,
            detected_intent=final_state.get("detected_intent"),
            activity_steps=final_state.get("tool_results", []),
            duplicate_candidates=final_state.get("duplicate_candidates", []),
            extraction_summary=retrieved.get("extraction_summary"),
            approval_request_id=approval_req_id,
            pending_approval=pending_approval,
        )

    async def list_conversations(
        self,
        restaurant_id: uuid.UUID,
        user_id: uuid.UUID,
        *,
        page: int = 1,
        page_size: int = 25,
    ) -> PaginatedResponse[AgentConversationResponse]:
        offset = (page - 1) * page_size
        rows, total = await self.agent_repo.list_conversations(
            restaurant_id, user_id, offset=offset, limit=page_size
        )
        total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
        return PaginatedResponse(
            items=[AgentConversationResponse.model_validate(c) for c in rows],
            meta=PaginationMeta(
                page=page,
                page_size=page_size,
                total=total,
                total_pages=total_pages,
            ),
        )

    async def get_conversation_detail(
        self,
        restaurant_id: uuid.UUID,
        user_id: uuid.UUID,
        conversation_id: uuid.UUID,
    ) -> AgentConversationDetailResponse:
        conv = await self.agent_repo.get_conversation(restaurant_id, user_id, conversation_id)
        if conv is None:
            raise NotFoundError("Conversation not found.")
        return AgentConversationDetailResponse(
            conversation=AgentConversationResponse.model_validate(conv),
            executions=[AgentExecutionResponse.model_validate(e) for e in conv.executions],
        )
