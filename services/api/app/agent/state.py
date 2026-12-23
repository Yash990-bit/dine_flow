import operator
from typing import Annotated, Any, Literal, TypedDict
from pydantic import BaseModel, ConfigDict, Field

AgentIntent = Literal[
    "menu_lookup",
    "extraction_analysis",
    "duplicate_check",
    "category_analysis",
    "restaurant_summary",
    "write_menu_item",
    "write_restaurant_profile",
    "write_menu_draft",
    "unsupported",
]


class IntentClassification(BaseModel):
    model_config = ConfigDict(extra="forbid")

    intent: AgentIntent
    confidence_level: Literal["high", "medium", "low"] = "high"
    rationale: str = Field(max_length=200)


class AgentState(TypedDict):
    user_id: str
    restaurant_id: str
    conversation_id: str
    request_id: str
    user_message: str
    conversation_messages: Annotated[list[dict[str, str]], operator.add]
    detected_intent: AgentIntent | None
    intent_confidence: str | None
    authenticated_context: dict[str, Any]
    restaurant_context: dict[str, Any]
    extraction_job_id: str | None
    extraction_results: dict[str, Any] | None
    existing_menu_items: list[dict[str, Any]]
    duplicate_candidates: list[dict[str, Any]]
    category_suggestions: list[dict[str, Any]]
    retrieved_data: dict[str, Any]
    tool_results: Annotated[list[dict[str, Any]], operator.add]
    action_proposal: dict[str, Any] | None
    approval_request_id: str | None
    approval_status: str | None
    execution_results: dict[str, Any] | None
    execution_status: Literal["RUNNING", "AWAITING_APPROVAL", "COMPLETED", "REJECTED", "FAILED"]
    validation_errors: list[str]
    response: str
    token_usage: dict[str, int]
    error_metadata: dict[str, Any] | None
