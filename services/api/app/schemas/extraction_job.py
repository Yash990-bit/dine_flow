import uuid
from datetime import datetime
from typing import Any
from pydantic import BaseModel, ConfigDict, Field
from app.ai.schemas.extraction import ExtractedMenuDocument
from app.models.extraction import ExtractionJobStatus


class ExtractionImageSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    original_filename: str
    mime_type: str
    size_bytes: int
    page_order: int
    source_type: str


class ExtractionResultResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    model_id: str
    prompt_version: str
    validated_draft: ExtractedMenuDocument
    warnings: list[Any]
    batch_results: list[Any]
    item_count: int
    needs_review_count: int
    created_at: datetime
    updated_at: datetime


class ExtractionJobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    restaurant_id: uuid.UUID
    created_by_user_id: uuid.UUID
    approved_menu_id: uuid.UUID | None
    status: ExtractionJobStatus
    target_menu_name: str | None
    page_count: int
    batch_count: int
    completed_batches: int
    retry_count: int
    model_id: str | None
    prompt_version: str | None
    token_usage: dict[str, Any]
    error_code: str | None
    error_message: str | None
    started_at: datetime | None
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime
    images: list[ExtractionImageSummary] = Field(default_factory=list)
    result: ExtractionResultResponse | None = None


class ExtractionReviewUpdateRequest(BaseModel):
    draft: ExtractedMenuDocument


class ExtractionCommitRequest(BaseModel):
    menu_name: str | None = Field(default=None, min_length=2, max_length=120)


class ExtractionCommitResponse(BaseModel):
    job_id: uuid.UUID
    menu_id: uuid.UUID
    menu_name: str
    status: str
    categories_created: int
    items_created: int
    variants_created: int
