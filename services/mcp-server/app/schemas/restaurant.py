from pydantic import BaseModel, ConfigDict, EmailStr, Field


class GetRestaurantInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    include_settings: bool = True


class ListRestaurantsInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=25, ge=1, le=50)
    search: str | None = Field(default=None, max_length=120)


class UpdateRestaurantDetailsInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str | None = Field(default=None, min_length=2, max_length=150)
    description: str | None = Field(default=None, max_length=1000)
    cuisine_type: str | None = Field(default=None, max_length=80)
    email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=40)
    address_line1: str | None = Field(default=None, max_length=255)
    city: str | None = Field(default=None, max_length=100)
