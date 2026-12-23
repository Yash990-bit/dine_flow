# DineFlow AI — Phase 7 Implementation Summary

## 1. Human-in-the-Loop & LangGraph Interrupt Architecture
- **Typed Proposals (`app/agent/proposals.py`)**: `ActionProposal` Pydantic model (`extra="forbid"`) with canonical SHA-256 `payload_hash` (`compute_payload_hash`), supporting `update_menu_item`, `update_restaurant_details`, and `create_menu_draft`.
- **LangGraph Nodes (`app/agent/approval_nodes.py`, `app/agent/graph.py`)**:
  - `action_proposal_builder`: Retrieves live target entity, checks unchanged values, builds `ActionProposal`.
  - `approval_request_creator`: Idempotently persists `ApprovalRequest` (`PENDING`) + `AuditLog` (`approval.created`) before `interrupt()`.
  - `human_approval`: Calls `langgraph.types.interrupt(...)` and, on resume via `Command(resume=...)`, re-fetches authoritative `ApprovalRequest` state from PostgreSQL (never trusting client/model booleans).
  - `approved_mcp_executor`: Revalidates live membership, expiry, stale target values, and `payload_hash`; transitions `APPROVED -> EXECUTING`; issues a one-time `ApprovalGrantToken` bound to `canonical_payload_hash` and `approval_request_id`; invokes **only** the single approved MCP write tool via `DineFlowMCPClient(..., allow_write_tools=True, allowed_tool_names={tool_name})`; records `EXECUTED` / `FAILED` + `AuditLog`.

## 2. Database & State Machine
- **Model & Migration**: `ApprovalRequest` & `ApprovalStatus` (`PENDING`, `APPROVED`, `REJECTED`, `EXPIRED`, `EXECUTING`, `EXECUTED`, `FAILED`, `CANCELLED`) in `app/models/approval.py` and `0005_phase7_approvals.py`.
- **State Machine**: `ALLOWED_APPROVAL_TRANSITIONS` + `assert_valid_approval_transition` prevent illegal transitions and duplicate decisions.
- **One-Time Grant Consumption & Idempotency**: `internal_mcp.py` verifies `canonical_payload_hash` and atomically sets `grant_consumed_at` so replaying the same grant is rejected (`403`).

## 3. PostgreSQL Checkpointer Policy
- `app/agent/checkpointer.py`: `LANGGRAPH_CHECKPOINTER_BACKEND=postgres` (or `APP_ENV=production`) requires PostgreSQL `AsyncPostgresSaver` and raises `503 CHECKPOINTER_UNAVAILABLE` rather than silently downgrading to `MemorySaver`.

## 4. Approval APIs & Frontend UI
- **APIs (`app/api/v1/endpoints/approvals.py`)**:
  - `GET /api/v1/restaurants/{restaurant_id}/approvals`
  - `GET /api/v1/restaurants/{restaurant_id}/approvals/{approval_id}`
  - `POST /api/v1/restaurants/{restaurant_id}/approvals/{approval_id}/decision` (`OWNER`/`MANAGER` only)
- **Frontend (`apps/web`)**: `/approvals` (Inbox), `/approvals/[approvalId]` (Before/After diff + Approve/Reject controls), and inline Approval Request Card in `/assistant`.

## 5. Actual Verification Results
- **`services/api` (`uv run pytest -v`)**: **30 passed in 4.81s** (including `test_hitl_approve_resumes_and_executes_mcp_write_with_idempotency`, `test_hitl_reject_resumes_without_write_and_stale_data_is_blocked`, `test_approval_state_machine_transitions`, and `test_postgres_checkpointer_does_not_silently_downgrade`).
- **`services/mcp-server` (`uv run pytest -v`)**: **3 passed in 0.45s**.
- **Alembic Offline SQL**: `0001` -> `0005` compiled cleanly.
- **Pending Live Checks**: Live PostgreSQL `AsyncPostgresSaver` persistence across process restarts (Docker daemon stopped) and live Groq `qwen/qwen3.8-27b` inference (`GROQ_API_KEY` unset).
