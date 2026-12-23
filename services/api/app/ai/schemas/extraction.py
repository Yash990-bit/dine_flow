from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator
from app.models.menu import DietaryLabel


class ExtractedMenuVariant(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=100)
    price: Decimal = Field(ge=Decimal("0.00"), max_digits=10, decimal_places=2)


class ExtractedMenuItem(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=160)
    description: str | None = Field(default=None, max_length=1000)
    price: Decimal | None = Field(default=None, ge=Decimal("0.00"), max_digits=10, decimal_places=2)
    currency: str | None = Field(default=None, min_length=3, max_length=3, pattern=r"^[A-Z]{3}$")
    dietary_label: DietaryLabel = DietaryLabel.UNKNOWN
    variants: list[ExtractedMenuVariant] = Field(default_factory=list)
    page_number: int = Field(default=1, ge=1)
    needs_review: bool = False
    review_flags: list[str] = Field(default_factory=list)

    @field_validator("dietary_label", mode="before")
    @classmethod
    def normalize_dietary_label(cls, value: object) -> DietaryLabel:
        if value is None or value == "":
            return DietaryLabel.UNKNOWN
        if isinstance(value, DietaryLabel):
            return value
        if isinstance(value, str):
            normalized = value.strip().lower()
            for member in DietaryLabel:
                if member.value == normalized:
                    return member
        raise ValueError(f"Unsupported dietary_label: {value}")

    @field_validator("currency", mode="before")
    @classmethod
    def uppercase_currency(cls, value: object) -> str | None:
        if value is None or value == "":
            return None
        if isinstance(value, str):
            return value.strip().upper()
        raise ValueError("Currency must be a 3-letter ISO code or null.")


class ExtractedMenuCategory(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=120)
    page_number: int = Field(default=1, ge=1)
    items: list[ExtractedMenuItem] = Field(default_factory=list)


class ExtractionWarning(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: str = Field(min_length=1, max_length=64)
    message: str = Field(min_length=1, max_length=500)
    page_number: int | None = Field(default=None, ge=1)


class ExtractionBatchResult(BaseModel):
    model_config = ConfigDict(extra="forbid")

    batch_index: int = Field(ge=0)
    page_numbers: list[int]
    status: Literal["SUCCEEDED", "FAILED"]
    error_code: str | None = None
    error_message: str | None = None
    prompt_tokens: int = 0
    completion_tokens: int = 0
    total_tokens: int = 0


class ExtractedMenuDocument(BaseModel):
    model_config = ConfigDict(extra="forbid")

    menu_name: str | None = Field(default=None, max_length=120)
    currency: str | None = Field(default=None, min_length=3, max_length=3, pattern=r"^[A-Z]{3}$")
    categories: list[ExtractedMenuCategory] = Field(default_factory=list)
    warnings: list[ExtractionWarning] = Field(default_factory=list)

    @field_validator("currency", mode="before")
    @classmethod
    def uppercase_currency(cls, value: object) -> str | None:
        if value is None or value == "":
            return None
        if isinstance(value, str):
            return value.strip().upper()
        raise ValueError("Currency must be a 3-letter ISO code or null.")
