import hashlib
import json
import re
import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field


def compute_payload_hash(payload: dict[str, Any]) -> str:
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"), default=str)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


class ActionProposal(BaseModel):
    model_config = ConfigDict(extra="forbid")

    proposal_id: str
    restaurant_id: str
    conversation_id: str
    execution_id: str
    requester_user_id: str
    operation_type: Literal[
        "update_menu_item",
        "create_menu_draft",
        "update_restaurant_details",
    ]
    mcp_tool_name: Literal[
        "update_menu_item",
        "create_menu_draft",
        "update_restaurant_details",
    ]
    target_entity_type: Literal["menu_item", "menu", "restaurant"]
    target_entity_id: str | None = None
    human_readable_summary: str = Field(min_length=3, max_length=300)
    reason: str | None = Field(default=None, max_length=500)
    current_values: dict[str, Any] = Field(default_factory=dict)
    proposed_values: dict[str, Any] = Field(default_factory=dict)
    canonical_payload: dict[str, Any] = Field(default_factory=dict)
    payload_hash: str = Field(min_length=64, max_length=64)
    risk_level: Literal["low", "medium", "high"] = "medium"
    required_permission: str
    created_at: datetime
    expires_at: datetime


class ParsedPriceUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    item_name: str
    new_price: Decimal = Field(ge=Decimal("0.00"))


class ParsedPhoneUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    phone: str = Field(min_length=5, max_length=40)


def parse_write_intent_rule_based(message: str) -> tuple[str, dict[str, Any]] | None:
    text = message.strip()
    lower = text.lower()

    # 1. Draft menu creation from extraction
    if any(k in lower for k in ("draft menu", "convert", "create menu")) and any(
        k in lower for k in ("extract", "uploaded", "breakfast", "lunch", "dinner")
    ):
        return "create_menu_draft", {}

    # 2. Restaurant phone/contact update
    if any(k in lower for k in ("restaurant", "contact", "phone")) and any(
        k in lower for k in ("update", "change", "set", "kar do")
    ):
        phone_match = re.search(r"(\+?\d[\d\s\-]{6,18}\d)", text)
        if phone_match:
            return "update_restaurant_details", {"phone": phone_match.group(1).strip()}

    # 3. Menu item price update (e.g., "Update Paneer Tikka price to 250" or "Paneer Tikka ka price 220 se 250 kar do")
    if any(k in lower for k in ("price", "rate", "cost")) and any(
        k in lower for k in ("update", "change", "set", "make", "kar do", "to")
    ):
        nums = re.findall(r"\b(\d+(?:\.\d{1,2})?)\b", text)
        if nums:
            new_price = Decimal(nums[-1]).quantize(Decimal("0.01"))
            # Extract candidate item name before "price" or "ka price"
            name_match = re.match(
                r"^(?:update|change|set)?\s*(?:the\s+)?(?:price\s+of\s+)?(.+?)(?:\s+ka)?\s+price\b",
                text,
                flags=re.IGNORECASE,
            )
            item_hint = name_match.group(1).strip() if name_match else text
            return "update_menu_item", {
                "item_hint": item_hint,
                "new_price": str(new_price),
            }

    return None
