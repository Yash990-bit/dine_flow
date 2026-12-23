import uuid
from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field
from app.models.menu import DietaryLabel, MenuStatus


class MenuCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    description: str | None = Field(default=None, max_length=1000)
    currency: str = Field(default="USD", min_length=3, max_length=3, pattern=r"^[A-Z]{3}$")


class MenuUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    description: str | None = Field(default=None, max_length=1000)
    status: MenuStatus | None = None
    is_active: bool | None = None
    sort_order: int | None = Field(default=None, ge=0)


class MenuResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    restaurant_id: uuid.UUID
    name: str
    description: str | None
    currency: str
    status: MenuStatus
    is_active: bool
    sort_order: int
    item_count: int = 0
    created_at: datetime
    updated_at: datetime


class CategoryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=500)
    display_order: int = Field(default=0, ge=0)


class CategoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=500)
    display_order: int | None = Field(default=None, ge=0)


class CategoryReorderRequest(BaseModel):
    ordered_category_ids: list[uuid.UUID] = Field(min_length=1)


class CategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    restaurant_id: uuid.UUID
    menu_id: uuid.UUID
    name: str
    description: str | None
    display_order: int
    created_at: datetime
    updated_at: datetime


class VariantCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    price: Decimal = Field(ge=Decimal("0.00"), max_digits=10, decimal_places=2)
    is_available: bool = True
    display_order: int = Field(default=0, ge=0)


class VariantUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    price: Decimal | None = Field(default=None, ge=Decimal("0.00"), max_digits=10, decimal_places=2)
    is_available: bool | None = None
    display_order: int | None = Field(default=None, ge=0)


class VariantResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    restaurant_id: uuid.UUID
    menu_item_id: uuid.UUID
    name: str
    price: Decimal
    is_available: bool
    display_order: int
    created_at: datetime
    updated_at: datetime


class ItemCreate(BaseModel):
    category_id: uuid.UUID
    name: str = Field(min_length=1, max_length=160)
    description: str | None = Field(default=None, max_length=1000)
    price: Decimal = Field(ge=Decimal("0.00"), max_digits=10, decimal_places=2)
    dietary_label: DietaryLabel = DietaryLabel.UNKNOWN
    is_available: bool = True
    display_order: int = Field(default=0, ge=0)


class ItemUpdate(BaseModel):
    category_id: uuid.UUID | None = None
    name: str | None = Field(default=None, min_length=1, max_length=160)
    description: str | None = Field(default=None, max_length=1000)
    price: Decimal | None = Field(default=None, ge=Decimal("0.00"), max_digits=10, decimal_places=2)
    dietary_label: DietaryLabel | None = None
    is_available: bool | None = None
    display_order: int | None = Field(default=None, ge=0)


class ItemAvailabilityUpdate(BaseModel):
    is_available: bool


class ItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    restaurant_id: uuid.UUID
    menu_id: uuid.UUID
    category_id: uuid.UUID
    name: str
    description: str | None
    price: Decimal
    currency: str
    dietary_label: DietaryLabel
    is_available: bool
    display_order: int
    variants: list[VariantResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime
