import uuid
from io import BytesIO
from pathlib import Path
from unittest.mock import AsyncMock, patch
import pytest
from httpx import AsyncClient
from PIL import Image
from sqlalchemy.ext.asyncio import AsyncSession
from app.ai.exceptions import GroqRateLimitError
from app.ai.schemas.extraction import (
    ExtractedMenuCategory,
    ExtractedMenuDocument,
    ExtractedMenuItem,
)
from app.ai.usage import TokenUsageSummary
from app.core.config import Settings, get_settings
from app.models.extraction import ExtractionJobStatus
from app.models.menu import DietaryLabel
from app.repositories.audit_repository import AuditRepository
from app.repositories.extraction_repository import ExtractionRepository
from app.repositories.menu_repository import MenuRepository
from app.repositories.restaurant_repository import RestaurantRepository
from app.services.extraction_job_service import ExtractionJobService
from app.storage.local import LocalStorageProvider


def _png_bytes() -> bytes:
    buf = BytesIO()
    Image.new("RGB", (120, 120), color=(255, 255, 255)).save(buf, format="PNG")
    return buf.getvalue()


async def _setup_owner_and_restaurant(client: AsyncClient, email: str) -> tuple[dict[str, str], str]:
    reg = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "full_name": "Extractor Owner", "password": "StrongPassword123!"},
    )
    assert reg.status_code == 201
    cookies = {"dineflow_session": reg.cookies["dineflow_session"]}
    rest = await client.post(
        "/api/v1/restaurants",
        json={"name": "Extraction Cafe", "currency": "INR"},
        cookies=cookies,
    )
    assert rest.status_code == 201
    return cookies, rest.json()["id"]


@pytest.mark.asyncio
async def test_upload_batching_review_and_commit_to_draft_menu(
    client: AsyncClient,
    db_session: AsyncSession,
    tmp_path: Path,
) -> None:
    cookies, rest_id = await _setup_owner_and_restaurant(client, "ext@dineflow.ai")
    png = _png_bytes()

    with patch("app.api.v1.endpoints.extractions.enqueue_extraction_job", new=AsyncMock()) as mock_enqueue, \
         patch.object(get_settings(), "menu_storage_root", str(tmp_path)):
        files = [("files", (f"page{i}.png", png, "image/png")) for i in range(1, 5)]
        upload_resp = await client.post(
            f"/api/v1/restaurants/{rest_id}/menu-extractions",
            files=files,
            data={"target_menu_name": "Weekend Brunch"},
            cookies=cookies,
        )

    assert upload_resp.status_code == 202
    job = upload_resp.json()
    assert job["status"] == "QUEUED"
    assert job["page_count"] == 4
    assert job["batch_count"] == 2  # 4 pages -> batches of [3, 1]
    assert mock_enqueue.await_count == 1
    job_id = uuid.UUID(job["id"])

    # Simulate worker processing with 1st batch returning missing price, 2nd batch returning item
    batch1_doc = ExtractedMenuDocument(
        menu_name="Weekend Brunch",
        currency="INR",
        categories=[
            ExtractedMenuCategory(
                name="Starters",
                page_number=1,
                items=[
                    ExtractedMenuItem(
                        name="Paneer Tikka",
                        price=None,
                        dietary_label=DietaryLabel.VEGETARIAN,
                        page_number=1,
                    )
                ],
            )
        ],
    )
    batch2_doc = ExtractedMenuDocument(
        menu_name="Weekend Brunch",
        currency="INR",
        categories=[
            ExtractedMenuCategory(
                name="Starters",
                page_number=4,
                items=[
                    ExtractedMenuItem(
                        name="Masala Chai",
                        price="80.00",
                        dietary_label=DietaryLabel.VEGETARIAN,
                        page_number=4,
                    )
                ],
            )
        ],
    )

    mock_provider = AsyncMock()
    mock_provider.extract_menu_from_images.side_effect = [
        (batch1_doc, {"batch": 1}, TokenUsageSummary(prompt_tokens=100, completion_tokens=50, total_tokens=150)),
        (batch2_doc, {"batch": 2}, TokenUsageSummary(prompt_tokens=60, completion_tokens=30, total_tokens=90)),
    ]

    settings = Settings(menu_storage_root=str(tmp_path), menu_image_batch_size=3)
    service = ExtractionJobService(
        db=db_session,
        settings=settings,
        storage=LocalStorageProvider(str(tmp_path)),
        extraction_repo=ExtractionRepository(db_session),
        restaurant_repo=RestaurantRepository(db_session),
        menu_repo=MenuRepository(db_session),
        audit_repo=AuditRepository(db_session),
    )
    processed = await service.process_job(job_id, mock_provider)
    assert processed.status == ExtractionJobStatus.NEEDS_REVIEW
    assert processed.completed_batches == 2
    assert processed.result is not None
    assert processed.result.needs_review_count == 1  # Paneer Tikka missing price

    # Commit before fixing missing price -> 422
    commit_fail = await client.post(
        f"/api/v1/restaurants/{rest_id}/menu-extractions/{job_id}/commit",
        json={},
        cookies=cookies,
    )
    assert commit_fail.status_code == 422

    # Fix price via review endpoint
    draft = processed.result.validated_draft.model_dump(mode="json")
    draft["categories"][0]["items"][0]["price"] = "220.00"
    draft["categories"][0]["items"][0]["needs_review"] = False
    draft["categories"][0]["items"][0]["review_flags"] = []

    review_resp = await client.patch(
        f"/api/v1/restaurants/{rest_id}/menu-extractions/{job_id}/review",
        json={"draft": draft},
        cookies=cookies,
    )
    assert review_resp.status_code == 200
    assert review_resp.json()["result"]["needs_review_count"] == 0

    # Commit creates DRAFT menu
    commit_ok = await client.post(
        f"/api/v1/restaurants/{rest_id}/menu-extractions/{job_id}/commit",
        json={},
        cookies=cookies,
    )
    assert commit_ok.status_code == 201
    c_body = commit_ok.json()
    assert c_body["status"] == "DRAFT"
    assert c_body["categories_created"] == 1
    assert c_body["items_created"] == 2

    # Outsider cannot view job or files
    outsider_cookies, _ = await _setup_owner_and_restaurant(client, "outsider_ext@dineflow.ai")
    forbidden = await client.get(
        f"/api/v1/restaurants/{rest_id}/menu-extractions/{job_id}",
        cookies=outsider_cookies,
    )
    assert forbidden.status_code == 403


@pytest.mark.asyncio
async def test_partial_batch_failure_preserves_succeeded_batch_and_allows_retry(
    client: AsyncClient,
    db_session: AsyncSession,
    tmp_path: Path,
) -> None:
    cookies, rest_id = await _setup_owner_and_restaurant(client, "partial@dineflow.ai")
    png = _png_bytes()

    with patch("app.api.v1.endpoints.extractions.enqueue_extraction_job", new=AsyncMock()), \
         patch.object(get_settings(), "menu_storage_root", str(tmp_path)):
        files = [("files", (f"p{i}.png", png, "image/png")) for i in range(1, 5)]
        resp = await client.post(
            f"/api/v1/restaurants/{rest_id}/menu-extractions",
            files=files,
            cookies=cookies,
        )
    job_id = uuid.UUID(resp.json()["id"])

    batch1_doc = ExtractedMenuDocument(
        menu_name="Partial Menu",
        currency="USD",
        categories=[
            ExtractedMenuCategory(
                name="Drinks",
                page_number=1,
                items=[ExtractedMenuItem(name="Espresso", price="4.00", page_number=1)],
            )
        ],
    )
    mock_provider = AsyncMock()
    mock_provider.extract_menu_from_images.side_effect = [
        (batch1_doc, {"b": 1}, TokenUsageSummary(prompt_tokens=50, completion_tokens=20, total_tokens=70)),
        GroqRateLimitError(),
    ]

    settings = Settings(menu_storage_root=str(tmp_path), menu_image_batch_size=3)
    service = ExtractionJobService(
        db=db_session,
        settings=settings,
        storage=LocalStorageProvider(str(tmp_path)),
        extraction_repo=ExtractionRepository(db_session),
        restaurant_repo=RestaurantRepository(db_session),
        menu_repo=MenuRepository(db_session),
        audit_repo=AuditRepository(db_session),
    )
    out = await service.process_job(job_id, mock_provider)
    assert out.status == ExtractionJobStatus.PARTIALLY_COMPLETED
    assert out.completed_batches == 1
    assert out.result is not None
    assert len(out.result.validated_draft.categories) == 1

    with patch("app.api.v1.endpoints.extractions.enqueue_extraction_job", new=AsyncMock()):
        retry_resp = await client.post(
            f"/api/v1/restaurants/{rest_id}/menu-extractions/{job_id}/retry",
            cookies=cookies,
        )
    assert retry_resp.status_code == 202
    assert retry_resp.json()["retry_count"] == 1
