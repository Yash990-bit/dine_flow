"""Phase 8 analytics composite indexes

Revision ID: 0006_phase8_analytics_indexes
Revises: 0005_phase7_approvals
Create Date: 2026-12-23
"""

from typing import Sequence, Union
from alembic import op

revision: str = "0006_phase8_analytics_indexes"
down_revision: Union[str, None] = "0005_phase7_approvals"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_index(
        "ix_menus_restaurant_status_created",
        "menus",
        ["restaurant_id", "status", "created_at"],
        unique=False,
    )
    op.create_index(
        "ix_menu_items_restaurant_menu_cat",
        "menu_items",
        ["restaurant_id", "menu_id", "category_id"],
        unique=False,
    )
    op.create_index(
        "ix_menu_items_restaurant_currency_price",
        "menu_items",
        ["restaurant_id", "currency", "price"],
        unique=False,
    )
    op.create_index(
        "ix_menu_items_restaurant_created",
        "menu_items",
        ["restaurant_id", "created_at"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_menu_items_restaurant_created", table_name="menu_items")
    op.drop_index("ix_menu_items_restaurant_currency_price", table_name="menu_items")
    op.drop_index("ix_menu_items_restaurant_menu_cat", table_name="menu_items")
    op.drop_index("ix_menus_restaurant_status_created", table_name="menus")
