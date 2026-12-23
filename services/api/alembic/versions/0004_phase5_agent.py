"""Phase 5 agent conversations and executions

Revision ID: 0004_phase5_agent
Revises: 0003_phase4_extractions
Create Date: 2026-12-23
"""

from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0004_phase5_agent"
down_revision: Union[str, None] = "0003_phase4_extractions"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "agent_conversations",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("restaurant_id", sa.Uuid(as_uuid=True), sa.ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("thread_id", sa.String(length=120), nullable=False, unique=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_agent_conv_rest_user_updated", "agent_conversations", ["restaurant_id", "user_id", "updated_at"], unique=False)

    exec_status = postgresql.ENUM(
        "RUNNING",
        "AWAITING_APPROVAL",
        "COMPLETED",
        "REJECTED",
        "FAILED",
        name="agent_execution_status",
        create_type=True,
    )
    op.create_table(
        "agent_executions",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("restaurant_id", sa.Uuid(as_uuid=True), sa.ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("conversation_id", sa.Uuid(as_uuid=True), sa.ForeignKey("agent_conversations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("intent", sa.String(length=80), nullable=True),
        sa.Column("status", exec_status, nullable=False, server_default="RUNNING"),
        sa.Column("user_message", sa.Text(), nullable=False),
        sa.Column("tool_calls_summary", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("token_usage", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("final_summary", sa.Text(), nullable=True),
        sa.Column("error_code", sa.String(length=64), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_agent_exec_rest_status_created", "agent_executions", ["restaurant_id", "status", "created_at"], unique=False)
    op.create_index("ix_agent_exec_conv_created", "agent_executions", ["conversation_id", "created_at"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_agent_exec_conv_created", table_name="agent_executions")
    op.drop_index("ix_agent_exec_rest_status_created", table_name="agent_executions")
    op.drop_table("agent_executions")
    sa.Enum("RUNNING", "AWAITING_APPROVAL", "COMPLETED", "REJECTED", "FAILED", name="agent_execution_status").drop(op.get_bind(), checkfirst=True)
    op.drop_index("ix_agent_conv_rest_user_updated", table_name="agent_conversations")
    op.drop_table("agent_conversations")
