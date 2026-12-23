"""Phase 3 restaurant description and menu management tables

Revision ID: 0002_phase3_menus
Revises: 0001_phase2_foundation
Create Date: 2026-12-23
"""

from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0002_phase3_menus"
down_revision: Union[str, None] = "0001_phase2_foundation"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("restaurants", sa.Column("description", sa.Text(), nullable=True))

    menu_status = postgresql.ENUM("DRAFT", "PUBLISHED", "ARCHIVED", name="menu_status", create_type=True)
    op.create_table(
        "menus",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("restaurant_id", sa.Uuid(as_uuid=True), sa.ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("currency", sa.String(length=3), nullable=False, server_default="USD"),
        sa.Column("status", menu_status, nullable=False, server_default="DRAFT"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("restaurant_id", "name", name="uq_menu_restaurant_name"),
    )
    op.create_index("ix_menus_restaurant_status_order", "menus", ["restaurant_id", "status", "sort_order"], unique=False)

    op.create_table(
        "menu_categories",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("restaurant_id", sa.Uuid(as_uuid=True), sa.ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("menu_id", sa.Uuid(as_uuid=True), sa.ForeignKey("menus.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("display_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("menu_id", "name", name="uq_category_menu_name"),
    )
    op.create_index("ix_menu_categories_restaurant_id", "menu_categories", ["restaurant_id"], unique=False)
    op.create_index("ix_menu_categories_menu_order", "menu_categories", ["menu_id", "display_order"], unique=False)

    dietary_label = postgresql.ENUM(
        "vegetarian",
        "non_vegetarian",
        "vegan",
        "gluten_free",
        "unknown",
        name="dietary_label",
        create_type=True,
    )
    op.create_table(
        "menu_items",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("restaurant_id", sa.Uuid(as_uuid=True), sa.ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("menu_id", sa.Uuid(as_uuid=True), sa.ForeignKey("menus.id", ondelete="CASCADE"), nullable=False),
        sa.Column("category_id", sa.Uuid(as_uuid=True), sa.ForeignKey("menu_categories.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("price", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("currency", sa.String(length=3), nullable=False, server_default="USD"),
        sa.Column("dietary_label", dietary_label, nullable=False, server_default="unknown"),
        sa.Column("is_available", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("display_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("category_id", "name", name="uq_item_category_name"),
        sa.CheckConstraint("price >= 0", name="ck_menu_item_price_non_negative"),
    )
    op.create_index("ix_menu_items_restaurant_available", "menu_items", ["restaurant_id", "is_available"], unique=False)
    op.create_index("ix_menu_items_restaurant_updated", "menu_items", ["restaurant_id", "updated_at"], unique=False)
    op.create_index("ix_menu_items_menu_cat_order", "menu_items", ["menu_id", "category_id", "display_order"], unique=False)

    op.create_table(
        "menu_variants",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("restaurant_id", sa.Uuid(as_uuid=True), sa.ForeignKey("restaurants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("menu_item_id", sa.Uuid(as_uuid=True), sa.ForeignKey("menu_items.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("price", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("is_available", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("display_order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("menu_item_id", "name", name="uq_variant_item_name"),
        sa.CheckConstraint("price >= 0", name="ck_menu_variant_price_non_negative"),
    )
    op.create_index("ix_menu_variants_item_order", "menu_variants", ["menu_item_id", "display_order"], unique=False)
    op.create_index("ix_menu_variants_restaurant_id", "menu_variants", ["restaurant_id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_menu_variants_restaurant_id", table_name="menu_variants")
    op.drop_index("ix_menu_variants_item_order", table_name="menu_variants")
    op.drop_table("menu_variants")

    op.drop_index("ix_menu_items_menu_cat_order", table_name="menu_items")
    op.drop_index("ix_menu_items_restaurant_updated", table_name="menu_items")
    op.drop_index("ix_menu_items_restaurant_available", table_name="menu_items")
    op.drop_table("menu_items")
    sa.Enum("vegetarian", "non_vegetarian", "vegan", "gluten_free", "unknown", name="dietary_label").drop(op.get_bind(), checkfirst=True)

    op.drop_index("ix_menu_categories_menu_order", table_name="menu_categories")
    op.drop_index("ix_menu_categories_restaurant_id", table_name="menu_categories")
    op.drop_table("menu_categories")

    op.drop_index("ix_menus_restaurant_status_order", table_name="menus")
    op.drop_table("menus")
    sa.Enum("DRAFT", "PUBLISHED", "ARCHIVED", name="menu_status").drop(op.get_bind(), checkfirst=True)

    op.drop_column("restaurants", "description")
