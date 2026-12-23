from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


class GetExistingMenuInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    menu_id: str | None = None
    include_unavailable: bool = True


class SearchMenuItemsInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    query: str = Field(default="", max_length=160)
    category_id: str | None = None
    is_available: bool | None = None
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=25, ge=1, le=50)


class GetMenuCategoriesInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    menu_id: str | None = None


class CheckDuplicateItemsInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    candidate_names: list[str] = Field(min_length=1, max_length=100)
    menu_id: str | None = None


class DraftVariantSchema(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=100)
    price: Decimal = Field(ge=Decimal("0.00"))


class DraftItemSchema(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=160)
    description: str | None = None
    price: Decimal = Field(ge=Decimal("0.00"))
    dietary_label: Literal["vegetarian", "non_vegetarian", "vegan", "gluten_free", "unknown"] = "unknown"
    variants: list[DraftVariantSchema] = Field(default_factory=list)


class DraftCategorySchema(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=120)
    items: list[DraftItemSchema] = Field(default_factory=list)


class CreateMenuDraftInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=2, max_length=120)
    description: str | None = None
    currency: str = Field(default="USD", min_length=3, max_length=3)
    categories: list[DraftCategorySchema] = Field(min_length=1)


class UpdateMenuItemInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    item_id: str = Field(min_length=32, max_length=64)
    name: str | None = Field(default=None, min_length=1, max_length=160)
    description: str | None = None
    price: Decimal | None = Field(default=None, ge=Decimal("0.00"))
    is_available: bool | None = None
    dietary_label: Literal["vegetarian", "non_vegetarian", "vegan", "gluten_free", "unknown"] | None = None


class GetMenuItemDetailsInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    item_id: str = Field(min_length=32, max_length=64)


class GetMenuSummaryInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    menu_id: str | None = None
