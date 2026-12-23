"""Phase 7 approval requests, grants, and idempotency

Revision ID: 0005_phase7_approvals
Revises: 0004_phase5_agent
Create Date: 2026-12-23
"""

from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0005_phase7_approvals"
down_revision: Union[str, None] = "0004_phase5_agent"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    approval_status = postgresql.ENUM(
        "PENDING",
        "APPROVED",
        "REJECTED",
        "EXPIRED",
        "EXECUTING",
        "EXECUTED",
        "FAILED",
        "CANCELLED",
        name="approval_status",
        create_type=True,
    )
    op.create_table(
        "approval_requests",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("restaurant_id", sa.Uuid(as_uuid=True), sa.ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("conversation_id", sa.Uuid(as_uuid=True), sa.ForeignKey("agent_conversations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("execution_id", sa.Uuid(as_uuid=True), sa.ForeignKey("agent_executions.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("requester_user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("approved_by_user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=True),
        sa.Column("operation_type", sa.String(length=80), nullable=False),
        sa.Column("mcp_tool_name", sa.String(length=80), nullable=False),
        sa.Column("target_entity_type", sa.String(length=64), nullable=False),
        sa.Column("target_entity_id", sa.String(length=64), nullable=True),
        sa.Column("human_readable_summary", sa.String(length=300), nullable=False),
        sa.Column("reason", sa.Text(), nullable=True),
        sa.Column("risk_level", sa.String(length=20), nullable=False, server_default="medium"),
        sa.Column("required_permission", sa.String(length=64), nullable=False),
        sa.Column("current_values", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("proposed_values", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("canonical_payload", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("payload_hash", sa.String(length=64), nullable=False),
        sa.Column("status", approval_status, nullable=False, server_default="PENDING"),
        sa.Column("rejection_reason", sa.Text(), nullable=True),
        sa.Column("approval_expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("decision_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("executed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("grant_jti", sa.String(length=64), nullable=True, unique=True),
        sa.Column("grant_expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("grant_consumed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("execution_idempotency_key", sa.String(length=120), nullable=False, unique=True),
        sa.Column("execution_result", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("failure_reason", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_approvals_rest_status_created", "approval_requests", ["restaurant_id", "status", "created_at"], unique=False)
    op.create_index("ix_approvals_requester", "approval_requests", ["requester_user_id"], unique=False)
    op.create_index("ix_approvals_approver", "approval_requests", ["approved_by_user_id"], unique=False)
    op.create_index("ix_approvals_expires_at", "approval_requests", ["approval_expires_at"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_approvals_expires_at", table_name="approval_requests")
    op.drop_index("ix_approvals_approver", table_name="approval_requests")
    op.drop_index("ix_approvals_requester", table_name="approval_requests")
    op.drop_index("ix_approvals_rest_status_created", table_name="approval_requests")
    op.drop_table("approval_requests")
    sa.Enum(
        "PENDING",
        "APPROVED",
        "REJECTED",
        "EXPIRED",
        "EXECUTING",
        "EXECUTED",
        "FAILED",
        "CANCELLED",
        name="approval_status",
    ).drop(op.get_bind(), checkfirst=True)
