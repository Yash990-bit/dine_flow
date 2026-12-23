import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Any
from langgraph.types import interrupt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.agent.mcp_client import DineFlowMCPClient, MCPServiceUnavailableError
from app.agent.proposals import (
    ActionProposal,
    compute_payload_hash,
    parse_write_intent_rule_based,
)
from app.agent.state import AgentState
from app.auth.scoped_token import (
    issue_approval_grant_token,
    issue_scoped_context_token,
)
from app.core.config import Settings
from app.database.base import utc_now
from app.models.approval import (
    ApprovalRequest,
    ApprovalStatus,
    assert_valid_approval_transition,
)
from app.models.menu import MenuItem
from app.models.restaurant import MembershipRole, Restaurant
from app.repositories.audit_repository import AuditRepository
from app.repositories.extraction_repository import ExtractionRepository
from app.repositories.membership_repository import MembershipRepository
from app.repositories.menu_repository import MenuRepository
from app.repositories.restaurant_repository import RestaurantRepository


class ApprovalWorkflowNodes:
    def __init__(
        self,
        db: AsyncSession,
        settings: Settings,
        mcp_client: DineFlowMCPClient | None = None,
    ) -> None:
        self.db = db
        self.settings = settings
        self.mcp_client = mcp_client
        self.restaurant_repo = RestaurantRepository(db)
        self.menu_repo = MenuRepository(db)
        self.extraction_repo = ExtractionRepository(db)
        self.membership_repo = MembershipRepository(db)
        self.audit_repo = AuditRepository(db)

    async def action_proposal_builder(self, state: AgentState) -> dict[str, Any]:
        # Never regenerate a proposal if one already exists on re-entry
        if state.get("action_proposal") and state.get("approval_request_id"):
            return {}

        restaurant_id = uuid.UUID(state["restaurant_id"])
        user_id = uuid.UUID(state["user_id"])
        role_str = (state.get("authenticated_context") or {}).get("role", "STAFF")
        if role_str not in ("OWNER", "MANAGER"):
            return {
                "execution_status": "FAILED",
                "error_metadata": {
                    "code": "FORBIDDEN",
                    "message": "Only restaurant OWNERs or MANAGERs can propose write operations.",
                },
            }

        parsed = parse_write_intent_rule_based(state["user_message"])
        intent = state.get("detected_intent")
        now = datetime.now(timezone.utc)
        expires = now + timedelta(minutes=self.settings.approval_expiry_minutes)

        if intent == "write_menu_item" or (parsed and parsed[0] == "update_menu_item"):
            params = parsed[1] if parsed else {}
            item_hint = str(params.get("item_hint", "")).strip().lower()
            new_price_str = params.get("new_price")
            if not new_price_str:
                return {
                    "execution_status": "FAILED",
                    "error_metadata": {"code": "VALIDATION_ERROR", "message": "Could not identify the target price."},
                }

            stmt = select(MenuItem).where(MenuItem.restaurant_id == restaurant_id)
            items = list((await self.db.execute(stmt)).scalars().all())
            matched = next(
                (i for i in items if i.name.strip().lower() in state["user_message"].lower() or (item_hint and item_hint in i.name.strip().lower())),
                None,
            )
            if matched is None:
                return {
                    "execution_status": "FAILED",
                    "error_metadata": {"code": "NOT_FOUND", "message": "Could not find a matching menu item in this restaurant."},
                }

            new_price = Decimal(new_price_str).quantize(Decimal("0.01"))
            if matched.price == new_price:
                return {
                    "execution_status": "FAILED",
                    "error_metadata": {
                        "code": "NO_CHANGE",
                        "message": f"{matched.name} is already priced at {matched.currency} {matched.price}.",
                    },
                }

            canonical = {"item_id": str(matched.id), "price": str(new_price)}
            proposal = ActionProposal(
                proposal_id=str(uuid.uuid4()),
                restaurant_id=str(restaurant_id),
                conversation_id=state["conversation_id"],
                execution_id=state["request_id"],
                requester_user_id=str(user_id),
                operation_type="update_menu_item",
                mcp_tool_name="update_menu_item",
                target_entity_type="menu_item",
                target_entity_id=str(matched.id),
                human_readable_summary=f"Update {matched.name} price from {matched.currency} {matched.price} to {matched.currency} {new_price}",
                reason=state["user_message"][:300],
                current_values={"name": matched.name, "price": str(matched.price), "currency": matched.currency},
                proposed_values={"name": matched.name, "price": str(new_price), "currency": matched.currency},
                canonical_payload=canonical,
                payload_hash=compute_payload_hash(canonical),
                risk_level="medium",
                required_permission="MANAGER",
                created_at=now,
                expires_at=expires,
            )
            return {
                "action_proposal": proposal.model_dump(mode="json"),
                "tool_results": [{"step": "action_proposal_builder", "label": "Prepared price update proposal"}],
            }

        if intent == "write_restaurant_profile" or (parsed and parsed[0] == "update_restaurant_details"):
            if role_str != "OWNER":
                return {
                    "execution_status": "FAILED",
                    "error_metadata": {"code": "FORBIDDEN", "message": "Only restaurant OWNERs can propose restaurant profile updates."},
                }
            params = parsed[1] if parsed else {}
            phone = params.get("phone")
            restaurant = await self.restaurant_repo.get_by_id(restaurant_id)
            if restaurant is None or not phone:
                return {
                    "execution_status": "FAILED",
                    "error_metadata": {"code": "VALIDATION_ERROR", "message": "Could not identify valid restaurant profile fields to update."},
                }
            canonical = {"phone": phone}
            proposal = ActionProposal(
                proposal_id=str(uuid.uuid4()),
                restaurant_id=str(restaurant_id),
                conversation_id=state["conversation_id"],
                execution_id=state["request_id"],
                requester_user_id=str(user_id),
                operation_type="update_restaurant_details",
                mcp_tool_name="update_restaurant_details",
                target_entity_type="restaurant",
                target_entity_id=str(restaurant.id),
                human_readable_summary=f"Update {restaurant.name} phone from {restaurant.phone or 'unset'} to {phone}",
                reason=state["user_message"][:300],
                current_values={"phone": restaurant.phone},
                proposed_values={"phone": phone},
                canonical_payload=canonical,
                payload_hash=compute_payload_hash(canonical),
                risk_level="medium",
                required_permission="OWNER",
                created_at=now,
                expires_at=expires,
            )
            return {
                "action_proposal": proposal.model_dump(mode="json"),
                "tool_results": [{"step": "action_proposal_builder", "label": "Prepared restaurant profile proposal"}],
            }

        # write_menu_draft from latest extraction job
        jobs, _ = await self.extraction_repo.list_jobs(restaurant_id, offset=0, limit=1)
        job = await self.extraction_repo.get_job(restaurant_id, jobs[0].id) if jobs else None
        if job is None or job.result is None:
            return {
                "execution_status": "FAILED",
                "error_metadata": {"code": "NOT_FOUND", "message": "No completed menu extraction draft found to convert."},
            }
        draft = job.result.validated_draft
        categories_payload: list[dict[str, Any]] = []
        for cat in draft.get("categories", []):
            items_payload: list[dict[str, Any]] = []
            for item in cat.get("items", []):
                if item.get("price") is None:
                    return {
                        "execution_status": "FAILED",
                        "error_metadata": {
                            "code": "MISSING_PRICE",
                            "message": f"Item '{item.get('name')}' is missing a price. Review the extraction before creating a draft menu.",
                        },
                    }
                items_payload.append(
                    {
                        "name": item["name"],
                        "description": item.get("description"),
                        "price": str(Decimal(str(item["price"])).quantize(Decimal("0.01"))),
                        "dietary_label": item.get("dietary_label", "unknown"),
                        "variants": item.get("variants", []),
                    }
                )
            categories_payload.append({"name": cat["name"], "items": items_payload})

        menu_name = job.target_menu_name or draft.get("menu_name") or f"AI Draft {now.strftime('%Y-%m-%d %H:%M')}"
        currency = draft.get("currency") or (state.get("restaurant_context") or {}).get("currency", "USD")
        canonical = {
            "name": menu_name,
            "description": "Created via AI Assistant with human approval",
            "currency": currency,
            "categories": categories_payload,
        }
        proposal = ActionProposal(
            proposal_id=str(uuid.uuid4()),
            restaurant_id=str(restaurant_id),
            conversation_id=state["conversation_id"],
            execution_id=state["request_id"],
            requester_user_id=str(user_id),
            operation_type="create_menu_draft",
            mcp_tool_name="create_menu_draft",
            target_entity_type="menu",
            target_entity_id=None,
            human_readable_summary=f"Create DRAFT menu '{menu_name}' ({len(categories_payload)} categories, {job.result.item_count} items)",
            reason=state["user_message"][:300],
            current_values={"menu_exists": False},
            proposed_values={"name": menu_name, "currency": currency, "category_count": len(categories_payload), "item_count": job.result.item_count},
            canonical_payload=canonical,
            payload_hash=compute_payload_hash(canonical),
            risk_level="high",
            required_permission="MANAGER",
            created_at=now,
            expires_at=expires,
        )
        return {
            "action_proposal": proposal.model_dump(mode="json"),
            "tool_results": [{"step": "action_proposal_builder", "label": "Prepared DRAFT menu proposal"}],
        }

    async def approval_request_creator(self, state: AgentState) -> dict[str, Any]:
        if state.get("error_metadata"):
            return {}
        # Idempotent on LangGraph interrupt re-entry!
        if state.get("approval_request_id"):
            return {}

        proposal_dict = state.get("action_proposal")
        if not proposal_dict:
            return {
                "execution_status": "FAILED",
                "error_metadata": {"code": "MISSING_PROPOSAL", "message": "No action proposal was generated."},
            }
        proposal = ActionProposal.model_validate(proposal_dict)

        approval = ApprovalRequest(
            restaurant_id=uuid.UUID(proposal.restaurant_id),
            conversation_id=uuid.UUID(proposal.conversation_id),
            execution_id=uuid.UUID(proposal.execution_id),
            requester_user_id=uuid.UUID(proposal.requester_user_id),
            operation_type=proposal.operation_type,
            mcp_tool_name=proposal.mcp_tool_name,
            target_entity_type=proposal.target_entity_type,
            target_entity_id=proposal.target_entity_id,
            human_readable_summary=proposal.human_readable_summary,
            reason=proposal.reason,
            risk_level=proposal.risk_level,
            required_permission=proposal.required_permission,
            current_values=proposal.current_values,
            proposed_values=proposal.proposed_values,
            canonical_payload=proposal.canonical_payload,
            payload_hash=proposal.payload_hash,
            status=ApprovalStatus.PENDING,
            approval_expires_at=proposal.expires_at,
            execution_idempotency_key=f"exec-{proposal.execution_id}",
        )
        self.db.add(approval)
        await self.db.flush()

        await self.audit_repo.create_log(
            actor_user_id=uuid.UUID(proposal.requester_user_id),
            restaurant_id=uuid.UUID(proposal.restaurant_id),
            action="approval.created",
            entity_type="approval_request",
            entity_id=approval.id,
            metadata={"operation": proposal.operation_type, "tool": proposal.mcp_tool_name},
        )
        await self.db.commit()

        return {
            "approval_request_id": str(approval.id),
            "approval_status": ApprovalStatus.PENDING.value,
            "execution_status": "AWAITING_APPROVAL",
            "tool_results": [{"step": "approval_request_creator", "label": "Created pending approval request"}],
        }

    async def human_approval(self, state: AgentState) -> dict[str, Any]:
        if state.get("error_metadata"):
            return {}

        approval_id = uuid.UUID(state["approval_request_id"])  # type: ignore[arg-type]
        restaurant_id = uuid.UUID(state["restaurant_id"])

        # Re-fetch authoritative approval state from DB first
        approval = (
            await self.db.execute(
                select(ApprovalRequest).where(
                    ApprovalRequest.id == approval_id,
                    ApprovalRequest.restaurant_id == restaurant_id,
                )
                .execution_options(populate_existing=True)
            )
        ).scalar_one_or_none()

        if approval is None:
            return {
                "execution_status": "FAILED",
                "error_metadata": {"code": "NOT_FOUND", "message": "Approval request not found."},
            }

        if approval.status == ApprovalStatus.PENDING:
            # Pause graph via LangGraph interrupt() — node re-enters from top when resumed!
            interrupt(
                {
                    "approval_request_id": str(approval.id),
                    "summary": approval.human_readable_summary,
                    "mcp_tool_name": approval.mcp_tool_name,
                    "current_values": approval.current_values,
                    "proposed_values": approval.proposed_values,
                    "expires_at": approval.approval_expires_at.isoformat(),
                    "required_role": approval.required_permission,
                }
            )
            # Re-fetch authoritative DB state after resume (never trust client/model resume payload alone)
            approval = (
                await self.db.execute(
                    select(ApprovalRequest).where(
                        ApprovalRequest.id == approval_id,
                        ApprovalRequest.restaurant_id == restaurant_id,
                    )
                    .execution_options(populate_existing=True)
                )
            ).scalar_one()

        if approval.status == ApprovalStatus.REJECTED:
            return {
                "approval_status": ApprovalStatus.REJECTED.value,
                "execution_status": "REJECTED",
                "tool_results": [{"step": "human_approval", "label": "Human rejected proposed action"}],
            }
        if approval.status == ApprovalStatus.EXPIRED:
            return {
                "approval_status": ApprovalStatus.EXPIRED.value,
                "execution_status": "FAILED",
                "error_metadata": {"code": "EXPIRED", "message": "Approval request has expired."},
            }
        if approval.status != ApprovalStatus.APPROVED:
            return {
                "approval_status": approval.status.value,
                "execution_status": "FAILED",
                "error_metadata": {"code": "INVALID_STATE", "message": f"Approval is in state {approval.status.value}."},
            }

        return {
            "approval_status": ApprovalStatus.APPROVED.value,
            "tool_results": [{"step": "human_approval", "label": "Human approved proposed action"}],
        }

    async def approved_mcp_executor(self, state: AgentState) -> dict[str, Any]:
        if state.get("error_metadata") or state.get("approval_status") != ApprovalStatus.APPROVED.value:
            return {}

        approval_id = uuid.UUID(state["approval_request_id"])  # type: ignore[arg-type]
        restaurant_id = uuid.UUID(state["restaurant_id"])

        approval = (
            await self.db.execute(
                select(ApprovalRequest)
                .where(
                    ApprovalRequest.id == approval_id,
                    ApprovalRequest.restaurant_id == restaurant_id,
                )
                .execution_options(populate_existing=True)
            )
        ).scalar_one_or_none()
        if approval is None:
            return {"execution_status": "FAILED", "error_metadata": {"code": "NOT_FOUND", "message": "Approval request missing."}}

        # Idempotent replay guard: if already executed, return stored result
        if approval.status == ApprovalStatus.EXECUTED and approval.execution_result is not None:
            return {
                "execution_status": "COMPLETED",
                "execution_results": approval.execution_result,
                "tool_results": [{"step": "approved_mcp_executor", "label": "Returned idempotent execution result"}],
            }

        # Revalidate approver membership & expiry
        approver_id = approval.approved_by_user_id or uuid.UUID(state["user_id"])
        membership = await self.membership_repo.get_membership(approver_id, restaurant_id)
        if membership is None or membership.role not in (MembershipRole.OWNER, MembershipRole.MANAGER):
            return {
                "execution_status": "FAILED",
                "error_metadata": {"code": "FORBIDDEN", "message": "Approver membership is no longer valid."},
            }

        now = utc_now()
        exp = approval.approval_expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if now > exp:
            approval.status = ApprovalStatus.EXPIRED
            await self.db.commit()
            return {
                "execution_status": "FAILED",
                "error_metadata": {"code": "EXPIRED", "message": "Approval expired before execution."},
            }

        # Stale target check for menu_item price updates
        if approval.operation_type == "update_menu_item" and approval.target_entity_id:
            item = (
                await self.db.execute(
                    select(MenuItem).where(
                        MenuItem.id == uuid.UUID(approval.target_entity_id),
                        MenuItem.restaurant_id == restaurant_id,
                    )
                )
            ).scalar_one_or_none()
            expected_price = approval.current_values.get("price")
            if item is None or (expected_price is not None and str(item.price) != str(expected_price)):
                approval.status = ApprovalStatus.FAILED
                approval.failure_reason = "Target item price changed after approval proposal was created (stale)."
                await self.db.commit()
                return {
                    "execution_status": "FAILED",
                    "error_metadata": {"code": "STALE_DATA", "message": approval.failure_reason},
                }

        # Verify canonical payload hash integrity
        if compute_payload_hash(approval.canonical_payload) != approval.payload_hash:
            approval.status = ApprovalStatus.FAILED
            approval.failure_reason = "Stored payload hash verification failed."
            await self.db.commit()
            return {
                "execution_status": "FAILED",
                "error_metadata": {"code": "HASH_MISMATCH", "message": approval.failure_reason},
            }

        assert_valid_approval_transition(approval.status, ApprovalStatus.EXECUTING)
        approval.status = ApprovalStatus.EXECUTING
        grant_jti = uuid.uuid4().hex
        grant_token = issue_approval_grant_token(
            self.settings,
            user_id=approver_id,
            restaurant_id=restaurant_id,
            operation=approval.mcp_tool_name,
            target_entity_id=approval.target_entity_id,
            target_entity_type=approval.target_entity_type,
            approval_request_id=approval.id,
            approved_by_user_id=approver_id,
            conversation_id=str(approval.conversation_id),
            execution_id=str(approval.execution_id),
            canonical_payload_hash=approval.payload_hash,
            allowed_operation_scope=approval.mcp_tool_name,
            jti=grant_jti,
            ttl_seconds=120,
        )
        approval.grant_jti = grant_jti
        approval.grant_expires_at = now + timedelta(seconds=120)
        await self.audit_repo.create_log(
            actor_user_id=approver_id,
            restaurant_id=restaurant_id,
            action="approval.grant_issued",
            entity_type="approval_request",
            entity_id=approval.id,
            metadata={"tool": approval.mcp_tool_name},
        )
        await self.db.commit()

        # Execute ONLY the exact single approved MCP write tool
        scoped_token = issue_scoped_context_token(
            self.settings,
            user_id=approver_id,
            restaurant_id=restaurant_id,
            role=membership.role,
            conversation_id=str(approval.conversation_id),
            execution_id=str(approval.execution_id),
            request_id=str(approval.execution_id),
        )
        httpx_factory = self.mcp_client.httpx_client_factory if self.mcp_client else None
        server_url = self.mcp_client.settings.mcp_server_url if self.mcp_client else self.settings.mcp_server_url
        exec_settings = self.settings.model_copy(update={"mcp_server_url": server_url})

        write_client = DineFlowMCPClient(
            exec_settings,
            scoped_token,
            allow_write_tools=True,
            allowed_tool_names={approval.mcp_tool_name},
            approval_grant_token=grant_token,
            httpx_client_factory=httpx_factory,
        )
        try:
            result = await write_client.call_tool(
                approval.mcp_tool_name,
                approval.canonical_payload,
            )
            approval.status = ApprovalStatus.EXECUTED
            approval.executed_at = utc_now()
            approval.execution_result = result
            await self.audit_repo.create_log(
                actor_user_id=approver_id,
                restaurant_id=restaurant_id,
                action="approval.executed",
                entity_type="approval_request",
                entity_id=approval.id,
                metadata={"tool": approval.mcp_tool_name},
            )
            await self.db.commit()
            return {
                "execution_status": "COMPLETED",
                "execution_results": result,
                "tool_results": [{"step": "approved_mcp_executor", "label": f"MCP Write: {approval.mcp_tool_name}"}],
            }
        except Exception as exc:
            approval.status = ApprovalStatus.FAILED
            approval.failure_reason = str(exc)[:400]
            await self.audit_repo.create_log(
                actor_user_id=approver_id,
                restaurant_id=restaurant_id,
                action="approval.execution_failed",
                entity_type="approval_request",
                entity_id=approval.id,
                metadata={"tool": approval.mcp_tool_name, "error": type(exc).__name__},
            )
            await self.db.commit()
            code = "MCP_UNAVAILABLE" if isinstance(exc, MCPServiceUnavailableError) else "EXECUTION_FAILED"
            return {
                "execution_status": "FAILED",
                "error_metadata": {"code": code, "message": f"Approved write execution failed: {exc}"},
            }
