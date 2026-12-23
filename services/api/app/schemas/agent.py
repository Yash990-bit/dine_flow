import uuid
from datetime import datetime
from typing import Any
from pydantic import BaseModel, ConfigDict, Field
from app.models.agent import AgentExecutionStatus


class AssistantChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    conversation_id: uuid.UUID | None = None
    extraction_job_id: uuid.UUID | None = None


class AgentExecutionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    restaurant_id: uuid.UUID
    conversation_id: uuid.UUID
    intent: str | None
    status: AgentExecutionStatus
    user_message: str
    tool_calls_summary: list[dict[str, Any]]
    token_usage: dict[str, Any]
    final_summary: str | None
    error_code: str | None
    completed_at: datetime | None
    created_at: datetime


class AssistantChatResponse(BaseModel):
    conversation_id: uuid.UUID
    thread_id: str
    execution: AgentExecutionResponse
    reply: str
    detected_intent: str | None
    activity_steps: list[dict[str, Any]]
    duplicate_candidates: list[dict[str, Any]] = Field(default_factory=list)
    extraction_summary: dict[str, Any] | None = None
    approval_request_id: uuid.UUID | None = None
    pending_approval: dict[str, Any] | None = None


class AgentConversationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    restaurant_id: uuid.UUID
    user_id: uuid.UUID
    title: str
    thread_id: str
    created_at: datetime
    updated_at: datetime


class AgentConversationDetailResponse(BaseModel):
    conversation: AgentConversationResponse
    executions: list[AgentExecutionResponse]
