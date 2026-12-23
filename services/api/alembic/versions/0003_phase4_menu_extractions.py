"""Phase 4 menu extraction jobs, images, and results

Revision ID: 0003_phase4_extractions
Revises: 0002_phase3_menus
Create Date: 2026-12-23
"""

from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0003_phase4_extractions"
down_revision: Union[str, None] = "0002_phase3_menus"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    extraction_status = postgresql.ENUM(
        "UPLOADED",
        "QUEUED",
        "PROCESSING",
        "PARTIALLY_COMPLETED",
        "NEEDS_REVIEW",
        "COMPLETED",
        "FAILED",
        name="extraction_job_status",
        create_type=True,
    )
    op.create_table(
        "menu_extraction_jobs",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("restaurant_id", sa.Uuid(as_uuid=True), sa.ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("created_by_user_id", sa.Uuid(as_uuid=True), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("approved_menu_id", sa.Uuid(as_uuid=True), sa.ForeignKey("menus.id", ondelete="SET NULL"), nullable=True),
        sa.Column("status", extraction_status, nullable=False, server_default="UPLOADED"),
        sa.Column("target_menu_name", sa.String(length=120), nullable=True),
        sa.Column("page_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("batch_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("completed_batches", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("retry_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("model_id", sa.String(length=100), nullable=True),
        sa.Column("prompt_version", sa.String(length=40), nullable=True),
        sa.Column("token_usage", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("error_code", sa.String(length=64), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_extraction_jobs_restaurant_status_created", "menu_extraction_jobs", ["restaurant_id", "status", "created_at"], unique=False)
    op.create_index("ix_extraction_jobs_created_by", "menu_extraction_jobs", ["created_by_user_id"], unique=False)

    op.create_table(
        "menu_images",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("restaurant_id", sa.Uuid(as_uuid=True), sa.ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("extraction_job_id", sa.Uuid(as_uuid=True), sa.ForeignKey("menu_extraction_jobs.id", ondelete="CASCADE"), nullable=False),
        sa.Column("storage_key", sa.String(length=255), nullable=False, unique=True),
        sa.Column("processed_storage_key", sa.String(length=255), nullable=True),
        sa.Column("original_filename", sa.String(length=255), nullable=False),
        sa.Column("mime_type", sa.String(length=64), nullable=False),
        sa.Column("size_bytes", sa.Integer(), nullable=False),
        sa.Column("page_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("source_type", sa.String(length=20), nullable=False, server_default="image"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_menu_images_job_order", "menu_images", ["extraction_job_id", "page_order"], unique=False)
    op.create_index("ix_menu_images_restaurant_id", "menu_images", ["restaurant_id"], unique=False)

    op.create_table(
        "menu_extraction_results",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("restaurant_id", sa.Uuid(as_uuid=True), sa.ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("extraction_job_id", sa.Uuid(as_uuid=True), sa.ForeignKey("menu_extraction_jobs.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("model_id", sa.String(length=100), nullable=False),
        sa.Column("prompt_version", sa.String(length=40), nullable=False),
        sa.Column("raw_payload", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("validated_draft", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("warnings", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("batch_results", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("item_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("needs_review_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_extraction_results_restaurant_created", "menu_extraction_results", ["restaurant_id", "created_at"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_extraction_results_restaurant_created", table_name="menu_extraction_results")
    op.drop_table("menu_extraction_results")
    op.drop_index("ix_menu_images_restaurant_id", table_name="menu_images")
    op.drop_index("ix_menu_images_job_order", table_name="menu_images")
    op.drop_table("menu_images")
    op.drop_index("ix_extraction_jobs_created_by", table_name="menu_extraction_jobs")
    op.drop_index("ix_extraction_jobs_restaurant_status_created", table_name="menu_extraction_jobs")
    op.drop_table("menu_extraction_jobs")
    sa.Enum(
        "UPLOADED",
        "QUEUED",
        "PROCESSING",
        "PARTIALLY_COMPLETED",
        "NEEDS_REVIEW",
        "COMPLETED",
        "FAILED",
        name="extraction_job_status",
    ).drop(op.get_bind(), checkfirst=True)
