import uuid
from fastapi import APIRouter, Depends, File, Form, Query, Response, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.auth.dependencies import get_current_user, require_restaurant_role
from app.core.config import Settings, get_settings
from app.database.session import get_db
from app.models.restaurant import MembershipRole, RestaurantMembership
from app.models.user import User
from app.repositories.audit_repository import AuditRepository
from app.repositories.extraction_repository import ExtractionRepository
from app.repositories.menu_repository import MenuRepository
from app.repositories.restaurant_repository import RestaurantRepository
from app.schemas.common import PaginatedResponse
from app.schemas.extraction_job import (
    ExtractionCommitRequest,
    ExtractionCommitResponse,
    ExtractionJobResponse,
    ExtractionReviewUpdateRequest,
)
from app.services.extraction_job_service import ExtractionJobService
from app.storage.local import LocalStorageProvider
from app.workers.extraction_worker import enqueue_extraction_job

router = APIRouter(
    prefix="/restaurants/{restaurant_id}/menu-extractions",
    tags=["menu-extractions"],
)

ALL_ROLES = {MembershipRole.OWNER, MembershipRole.MANAGER, MembershipRole.STAFF}
EDITOR_ROLES = {MembershipRole.OWNER, MembershipRole.MANAGER}


def _service(db: AsyncSession, settings: Settings) -> ExtractionJobService:
    return ExtractionJobService(
        db=db,
        settings=settings,
        storage=LocalStorageProvider(settings.menu_storage_root),
        extraction_repo=ExtractionRepository(db),
        restaurant_repo=RestaurantRepository(db),
        menu_repo=MenuRepository(db),
        audit_repo=AuditRepository(db),
    )


@router.post("", response_model=ExtractionJobResponse, status_code=status.HTTP_202_ACCEPTED)
async def create_extraction_job(
    restaurant_id: uuid.UUID,
    files: list[UploadFile] = File(...),
    target_menu_name: str | None = Form(default=None),
    _: RestaurantMembership = Depends(require_restaurant_role(EDITOR_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> ExtractionJobResponse:
    loaded_files: list[tuple[str, bytes]] = []
    for f in files:
        content = await f.read()
        loaded_files.append((f.filename or "upload", content))

    return await _service(db, settings).create_job_from_uploads(
        restaurant_id,
        current_user.id,
        loaded_files,
        target_menu_name=target_menu_name,
        enqueue_fn=enqueue_extraction_job,
    )


@router.get("", response_model=PaginatedResponse[ExtractionJobResponse])
async def list_extraction_jobs(
    restaurant_id: uuid.UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
    _: RestaurantMembership = Depends(require_restaurant_role(EDITOR_ROLES)),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> PaginatedResponse[ExtractionJobResponse]:
    return await _service(db, settings).list_jobs(
        restaurant_id, page=page, page_size=page_size
    )


@router.get("/{job_id}", response_model=ExtractionJobResponse)
async def get_extraction_job(
    restaurant_id: uuid.UUID,
    job_id: uuid.UUID,
    _: RestaurantMembership = Depends(require_restaurant_role(EDITOR_ROLES)),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> ExtractionJobResponse:
    return await _service(db, settings).get_job(restaurant_id, job_id)


@router.post("/{job_id}/retry", response_model=ExtractionJobResponse, status_code=status.HTTP_202_ACCEPTED)
async def retry_extraction_job(
    restaurant_id: uuid.UUID,
    job_id: uuid.UUID,
    _: RestaurantMembership = Depends(require_restaurant_role(EDITOR_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> ExtractionJobResponse:
    return await _service(db, settings).retry_job(
        restaurant_id, job_id, current_user.id, enqueue_fn=enqueue_extraction_job
    )


@router.get("/{job_id}/files/{file_id}")
async def get_extraction_file(
    restaurant_id: uuid.UUID,
    job_id: uuid.UUID,
    file_id: uuid.UUID,
    _: RestaurantMembership = Depends(require_restaurant_role(ALL_ROLES)),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> Response:
    image, data = await _service(db, settings).get_authorized_file(
        restaurant_id, job_id, file_id
    )
    return Response(
        content=data,
        media_type=image.mime_type,
        headers={
            "Content-Disposition": f'inline; filename="{image.original_filename}"',
            "Cache-Control": "private, max-age=3600",
        },
    )


@router.patch("/{job_id}/review", response_model=ExtractionJobResponse)
async def update_extraction_review(
    restaurant_id: uuid.UUID,
    job_id: uuid.UUID,
    payload: ExtractionReviewUpdateRequest,
    _: RestaurantMembership = Depends(require_restaurant_role(EDITOR_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> ExtractionJobResponse:
    return await _service(db, settings).update_review(
        restaurant_id, job_id, current_user.id, payload.draft
    )


@router.post("/{job_id}/commit", response_model=ExtractionCommitResponse, status_code=status.HTTP_201_CREATED)
async def commit_extraction_to_draft_menu(
    restaurant_id: uuid.UUID,
    job_id: uuid.UUID,
    payload: ExtractionCommitRequest,
    _: RestaurantMembership = Depends(require_restaurant_role(EDITOR_ROLES)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> ExtractionCommitResponse:
    return await _service(db, settings).commit_to_draft_menu(
        restaurant_id,
        job_id,
        current_user.id,
        override_menu_name=payload.menu_name,
    )
