import enum
import uuid
from decimal import Decimal
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Enum,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database.base import Base, TimestampMixin


class MenuStatus(str, enum.Enum):
    DRAFT = "DRAFT"
    PUBLISHED = "PUBLISHED"
    ARCHIVED = "ARCHIVED"


class DietaryLabel(str, enum.Enum):
    VEGETARIAN = "vegetarian"
    NON_VEGETARIAN = "non_vegetarian"
    VEGAN = "vegan"
    GLUTEN_FREE = "gluten_free"
    UNKNOWN = "unknown"


class Menu(Base, TimestampMixin):
    __tablename__ = "menus"
    __table_args__ = (
        UniqueConstraint("restaurant_id", "name", name="uq_menu_restaurant_name"),
        Index("ix_menus_restaurant_status_order", "restaurant_id", "status", "sort_order"),
        Index("ix_menus_restaurant_status_created", "restaurant_id", "status", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    restaurant_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    currency: Mapped[str] = mapped_column(String(3), default="USD", nullable=False)
    status: Mapped[MenuStatus] = mapped_column(
        Enum(MenuStatus, name="menu_status", native_enum=True),
        default=MenuStatus.DRAFT,
        nullable=False,
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    categories: Mapped[list["MenuCategory"]] = relationship(
        back_populates="menu",
        cascade="all, delete-orphan",
        order_by="MenuCategory.display_order",
    )


class MenuCategory(Base, TimestampMixin):
    __tablename__ = "menu_categories"
    __table_args__ = (
        UniqueConstraint("menu_id", "name", name="uq_category_menu_name"),
        Index("ix_menu_categories_restaurant_id", "restaurant_id"),
        Index("ix_menu_categories_menu_order", "menu_id", "display_order"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    restaurant_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
    )
    menu_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("menus.id", ondelete="CASCADE"),
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    display_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    menu: Mapped["Menu"] = relationship(back_populates="categories")
    items: Mapped[list["MenuItem"]] = relationship(
        back_populates="category",
        cascade="all, delete-orphan",
        order_by="MenuItem.display_order",
    )


class MenuItem(Base, TimestampMixin):
    __tablename__ = "menu_items"
    __table_args__ = (
        UniqueConstraint("category_id", "name", name="uq_item_category_name"),
        CheckConstraint("price >= 0", name="ck_menu_item_price_non_negative"),
        Index("ix_menu_items_restaurant_available", "restaurant_id", "is_available"),
        Index("ix_menu_items_restaurant_updated", "restaurant_id", "updated_at"),
        Index("ix_menu_items_menu_cat_order", "menu_id", "category_id", "display_order"),
        Index("ix_menu_items_restaurant_menu_cat", "restaurant_id", "menu_id", "category_id"),
        Index("ix_menu_items_restaurant_currency_price", "restaurant_id", "currency", "price"),
        Index("ix_menu_items_restaurant_created", "restaurant_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    restaurant_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
    )
    menu_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("menus.id", ondelete="CASCADE"),
        nullable=False,
    )
    category_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("menu_categories.id", ondelete="CASCADE"),
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="USD", nullable=False)
    dietary_label: Mapped[DietaryLabel] = mapped_column(
        Enum(DietaryLabel, name="dietary_label", native_enum=True, values_callable=lambda e: [m.value for m in e]),
        default=DietaryLabel.UNKNOWN,
        nullable=False,
    )
    is_available: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    display_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    category: Mapped["MenuCategory"] = relationship(back_populates="items")
    variants: Mapped[list["MenuVariant"]] = relationship(
        back_populates="menu_item",
        cascade="all, delete-orphan",
        order_by="MenuVariant.display_order",
    )


class MenuVariant(Base, TimestampMixin):
    __tablename__ = "menu_variants"
    __table_args__ = (
        UniqueConstraint("menu_item_id", "name", name="uq_variant_item_name"),
        CheckConstraint("price >= 0", name="ck_menu_variant_price_non_negative"),
        Index("ix_menu_variants_item_order", "menu_item_id", "display_order"),
        Index("ix_menu_variants_restaurant_id", "restaurant_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    restaurant_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("restaurants.id", ondelete="CASCADE"),
        nullable=False,
    )
    menu_item_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("menu_items.id", ondelete="CASCADE"),
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    is_available: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    display_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    menu_item: Mapped["MenuItem"] = relationship(back_populates="variants")
