import uuid
from datetime import datetime
from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field
from app.models.approval import ApprovalStatus


class ApprovalRequestResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    restaurant_id: uuid.UUID
    conversation_id: uuid.UUID
    execution_id: uuid.UUID
    requester_user_id: uuid.UUID
    approved_by_user_id: uuid.UUID | None
    operation_type: str
    mcp_tool_name: str
    target_entity_type: str
    target_entity_id: str | None
    human_readable_summary: str
    reason: str | None
    risk_level: str
    required_permission: str
    current_values: dict[str, Any]
    proposed_values: dict[str, Any]
    status: ApprovalStatus
    rejection_reason: str | None
    approval_expires_at: datetime
    decision_at: datetime | None
    executed_at: datetime | None
    execution_result: dict[str, Any] | None
    failure_reason: str | None
    created_at: datetime
    updated_at: datetime


class ApprovalDecisionRequest(BaseModel):
    decision: Literal["approve", "reject"]
    reason: str | None = Field(default=None, max_length=500)


class ApprovalDecisionResponse(BaseModel):
    approval: ApprovalRequestResponse
    execution_status: str
    reply: str
