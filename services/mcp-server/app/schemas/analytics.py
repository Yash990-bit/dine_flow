from pydantic import BaseModel, ConfigDict, Field


class GetRestaurantAnalyticsInput(BaseModel):
    model_config = ConfigDict(extra="forbid")


class GetCategorySummaryInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    menu_id: str | None = None


class GetMenuStatisticsInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    menu_id: str | None = None


class GetRecentMenuActivityInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    limit: int = Field(default=15, ge=1, le=50)
