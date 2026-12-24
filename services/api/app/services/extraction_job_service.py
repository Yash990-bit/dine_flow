import logging
import math
import uuid
from collections.abc import Awaitable, Callable
from datetime import datetime, timezone
from pathlib import Path
from sqlalchemy.ext.asyncio import AsyncSession
from app.cache.invalidation import invalidate_restaurant_analytics
from app.ai.prompts.menu_extraction import PROMPT_VERSION
from app.ai.providers.groq_provider import GroqProvider
from app.ai.schemas.extraction import ExtractedMenuDocument
from app.ai.services.menu_extraction_service import MenuExtractionService
from app.core.config import Settings
from app.core.exceptions import AppException, ConflictError, NotFoundError
from app.media.image_processor import ProcessedImage, validate_and_process_image
from app.media.pdf_processor import is_pdf_signature, render_pdf_to_images
from app.models.extraction import (
    ExtractionJobStatus,
    MenuExtractionJob,
    MenuExtractionResult,
    MenuImage,
)
from app.models.menu import (
    Menu,
    MenuCategory,
    MenuItem,
    MenuStatus,
    MenuVariant,
)
from app.repositories.audit_repository import AuditRepository
from app.repositories.extraction_repository import ExtractionRepository
from app.repositories.menu_repository import MenuRepository
from app.repositories.restaurant_repository import RestaurantRepository
from app.schemas.common import PaginatedResponse, PaginationMeta
from app.schemas.extraction_job import (
    ExtractionCommitResponse,
    ExtractionJobResponse,
)
from app.storage.base import StorageProvider

logger = logging.getLogger("dineflow.extraction")

EnqueueFunc = Callable[[uuid.UUID], Awaitable[None]]


def _count_items_and_review(doc: ExtractedMenuDocument) -> tuple[int, int]:
    total = 0
    needs_review = 0
    for cat in doc.categories:
        for item in cat.items:
            total += 1
            if item.needs_review or item.price is None:
                needs_review += 1
    return total, needs_review


class ExtractionJobService:
    def __init__(
        self,
        db: AsyncSession,
        settings: Settings,
        storage: StorageProvider,
        extraction_repo: ExtractionRepository,
        restaurant_repo: RestaurantRepository,
        menu_repo: MenuRepository,
        audit_repo: AuditRepository,
    ) -> None:
        self.db = db
        self.settings = settings
        self.storage = storage
        self.extraction_repo = extraction_repo
        self.restaurant_repo = restaurant_repo
        self.menu_repo = menu_repo
        self.audit_repo = audit_repo

    async def create_job_from_uploads(
        self,
        restaurant_id: uuid.UUID,
        user_id: uuid.UUID,
        files: list[tuple[str, bytes]],
        *,
        target_menu_name: str | None = None,
        enqueue_fn: EnqueueFunc | None = None,
    ) -> ExtractionJobResponse:
        if not files:
            raise AppException("NO_FILES", "Please upload at least one menu image or PDF.", 400)

        max_bytes = self.settings.menu_max_file_size_mb * 1024 * 1024
        pages_to_store: list[tuple[str, str, ProcessedImage]] = []

        for filename, raw_bytes in files:
            safe_name = Path(filename or "upload").name[:250]
            ext = Path(safe_name).suffix.lower()
            if ext == ".pdf" or is_pdf_signature(raw_bytes):
                rendered_pages = render_pdf_to_images(
                    raw_bytes,
                    max_file_size_bytes=max_bytes,
                    max_pages=self.settings.menu_max_pdf_pages,
                )
                for idx, p_img in enumerate(rendered_pages, start=1):
                    pages_to_store.append((f"{safe_name}#page-{idx}", "pdf_page", p_img))
            else:
                if ext not in {".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif", ".bmp"}:
                    raise AppException(
                        "UNSUPPORTED_EXTENSION",
                        f"Unsupported file extension '{ext}'. Allowed: .jpg, .jpeg, .png, .webp, .avif, .gif, .bmp, .pdf.",
                        415,
                    )
                p_img = validate_and_process_image(raw_bytes, max_file_size_bytes=max_bytes)
                pages_to_store.append((safe_name, "image", p_img))

        if len(pages_to_store) > self.settings.menu_max_pdf_pages:
            raise AppException(
                "PAGE_LIMIT_EXCEEDED",
                f"Total pages ({len(pages_to_store)}) exceed maximum of {self.settings.menu_max_pdf_pages}.",
                400,
            )

        batch_size = max(1, min(self.settings.menu_image_batch_size, 3))
        batch_count = math.ceil(len(pages_to_store) / batch_size)

        job = MenuExtractionJob(
            restaurant_id=restaurant_id,
            created_by_user_id=user_id,
            status=ExtractionJobStatus.UPLOADED,
            target_menu_name=target_menu_name.strip() if target_menu_name else None,
            page_count=len(pages_to_store),
            batch_count=batch_count,
            model_id=self.settings.groq_vision_model,
            prompt_version=PROMPT_VERSION,
        )
        self.db.add(job)
        await self.db.flush()

        for order_idx, (orig_name, source_type, p_img) in enumerate(pages_to_store, start=1):
            orig_key = f"{restaurant_id}/{job.id}/orig-{uuid.uuid4().hex}"
            proc_key = f"{restaurant_id}/{job.id}/proc-{uuid.uuid4().hex}.jpg"
            await self.storage.save_bytes(orig_key, p_img.original_bytes)
            await self.storage.save_bytes(proc_key, p_img.processed_bytes)

            self.db.add(
                MenuImage(
                    restaurant_id=restaurant_id,
                    extraction_job_id=job.id,
                    storage_key=orig_key,
                    processed_storage_key=proc_key,
                    original_filename=orig_name,
                    mime_type=p_img.mime_type,
                    size_bytes=len(p_img.original_bytes),
                    page_order=order_idx,
                    source_type=source_type,
                )
            )

        job.status = ExtractionJobStatus.QUEUED
        await self.audit_repo.create_log(
            actor_user_id=user_id,
            restaurant_id=restaurant_id,
            action="extraction.created",
            entity_type="menu_extraction_job",
            entity_id=job.id,
            metadata={"page_count": job.page_count, "batch_count": job.batch_count},
        )
        await self.db.commit()
        await invalidate_restaurant_analytics(
            restaurant_id, sections=["overview", "extractions", "activity"]
        )

        if enqueue_fn is not None:
            await enqueue_fn(job.id)

        loaded = await self.extraction_repo.get_job(restaurant_id, job.id)
        return ExtractionJobResponse.model_validate(loaded)

    async def process_job(
        self,
        job_id: uuid.UUID,
        provider: GroqProvider,
    ) -> ExtractionJobResponse:
        job = await self.extraction_repo.get_job_by_id(job_id)
        if job is None:
            raise NotFoundError("Extraction job not found.")

        if job.status in (ExtractionJobStatus.COMPLETED, ExtractionJobStatus.PROCESSING):
            return ExtractionJobResponse.model_validate(job)

        job.status = ExtractionJobStatus.PROCESSING
        job.started_at = datetime.now(timezone.utc)
        job.error_code = None
        job.error_message = None
        await self.db.commit()
        await invalidate_restaurant_analytics(
            job.restaurant_id, sections=["overview", "extractions"]
        )

        restaurant = await self.restaurant_repo.get_by_id(job.restaurant_id)
        restaurant_name = restaurant.name if restaurant else None

        pages: list[tuple[int, bytes, str]] = []
        for img in sorted(job.images, key=lambda x: x.page_order):
            key = img.processed_storage_key or img.storage_key
            img_bytes = await self.storage.read_bytes(key)
            mime = "image/jpeg" if img.processed_storage_key else img.mime_type
            pages.append((img.page_order, img_bytes, mime))

        service = MenuExtractionService(
            provider=provider,
            batch_size=self.settings.menu_image_batch_size,
        )
        outcome = await service.extract_pages(pages, restaurant_name=restaurant_name)

        job.completed_batches = outcome.completed_batches
        job.token_usage = outcome.token_usage.model_dump()
        job.completed_at = datetime.now(timezone.utc)

        if outcome.completed_batches == 0:
            job.status = ExtractionJobStatus.FAILED
            first_fail = next((b for b in outcome.batch_results if b.status == "FAILED"), None)
            job.error_code = first_fail.error_code if first_fail else "EXTRACTION_FAILED"
            job.error_message = first_fail.error_message if first_fail else "All batches failed."
        else:
            if outcome.completed_batches < outcome.total_batches:
                job.status = ExtractionJobStatus.PARTIALLY_COMPLETED
            else:
                job.status = ExtractionJobStatus.NEEDS_REVIEW

            draft_dict = outcome.document.model_dump(mode="json")
            item_count, needs_review_count = _count_items_and_review(outcome.document)
            warnings_list = [w.model_dump(mode="json") for w in outcome.document.warnings]
            batches_list = [b.model_dump(mode="json") for b in outcome.batch_results]

            if job.result is None:
                self.db.add(
                    MenuExtractionResult(
                        restaurant_id=job.restaurant_id,
                        extraction_job_id=job.id,
                        model_id=self.settings.groq_vision_model,
                        prompt_version=PROMPT_VERSION,
                        raw_payload={"batches": outcome.raw_batches},
                        validated_draft=draft_dict,
                        warnings=warnings_list,
                        batch_results=batches_list,
                        item_count=item_count,
                        needs_review_count=needs_review_count,
                    )
                )
            else:
                job.result.raw_payload = {"batches": outcome.raw_batches}
                job.result.validated_draft = draft_dict
                job.result.warnings = warnings_list
                job.result.batch_results = batches_list
                job.result.item_count = item_count
                job.result.needs_review_count = needs_review_count

        await self.db.commit()
        await invalidate_restaurant_analytics(
            job.restaurant_id, sections=["overview", "extractions", "activity"]
        )
        refreshed = await self.extraction_repo.get_job(job.restaurant_id, job.id)
        logger.info(
            "extraction_job_finished job_id=%s restaurant_id=%s status=%s batches=%s/%s",
            job.id,
            job.restaurant_id,
            job.status.value,
            job.completed_batches,
            job.batch_count,
        )
        return ExtractionJobResponse.model_validate(refreshed)

    async def list_jobs(
        self,
        restaurant_id: uuid.UUID,
        *,
        page: int = 1,
        page_size: int = 25,
    ) -> PaginatedResponse[ExtractionJobResponse]:
        offset = (page - 1) * page_size
        rows, total = await self.extraction_repo.list_jobs(
            restaurant_id, offset=offset, limit=page_size
        )
        total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
        return PaginatedResponse(
            items=[ExtractionJobResponse.model_validate(j) for j in rows],
            meta=PaginationMeta(
                page=page,
                page_size=page_size,
                total=total,
                total_pages=total_pages,
            ),
        )

    async def get_job(
        self,
        restaurant_id: uuid.UUID,
        job_id: uuid.UUID,
    ) -> ExtractionJobResponse:
        job = await self.extraction_repo.get_job(restaurant_id, job_id)
        if job is None:
            raise NotFoundError("Extraction job not found.")
        return ExtractionJobResponse.model_validate(job)

    async def retry_job(
        self,
        restaurant_id: uuid.UUID,
        job_id: uuid.UUID,
        user_id: uuid.UUID,
        enqueue_fn: EnqueueFunc | None = None,
    ) -> ExtractionJobResponse:
        job = await self.extraction_repo.get_job(restaurant_id, job_id)
        if job is None:
            raise NotFoundError("Extraction job not found.")
        if job.status not in (
            ExtractionJobStatus.FAILED,
            ExtractionJobStatus.PARTIALLY_COMPLETED,
        ):
            raise ConflictError("Only failed or partially completed jobs can be retried.")
        if job.retry_count >= 5:
            raise ConflictError("Maximum retry limit reached for this extraction job.")

        job.retry_count += 1
        job.status = ExtractionJobStatus.QUEUED
        job.error_code = None
        job.error_message = None
        await self.audit_repo.create_log(
            actor_user_id=user_id,
            restaurant_id=restaurant_id,
            action="extraction.retried",
            entity_type="menu_extraction_job",
            entity_id=job.id,
            metadata={"retry_count": job.retry_count},
        )
        await self.db.commit()
        await invalidate_restaurant_analytics(
            restaurant_id, sections=["overview", "extractions", "activity"]
        )

        if enqueue_fn is not None:
            await enqueue_fn(job.id)

        refreshed = await self.extraction_repo.get_job(restaurant_id, job.id)
        return ExtractionJobResponse.model_validate(refreshed)

    async def update_review(
        self,
        restaurant_id: uuid.UUID,
        job_id: uuid.UUID,
        user_id: uuid.UUID,
        draft: ExtractedMenuDocument,
    ) -> ExtractionJobResponse:
        job = await self.extraction_repo.get_job(restaurant_id, job_id)
        if job is None or job.result is None:
            raise NotFoundError("Extraction result not found.")
        if job.status == ExtractionJobStatus.COMPLETED:
            raise ConflictError("Completed extraction jobs cannot be edited.")

        item_count, needs_review_count = _count_items_and_review(draft)
        job.result.validated_draft = draft.model_dump(mode="json")
        job.result.warnings = [w.model_dump(mode="json") for w in draft.warnings]
        job.result.item_count = item_count
        job.result.needs_review_count = needs_review_count

        await self.audit_repo.create_log(
            actor_user_id=user_id,
            restaurant_id=restaurant_id,
            action="extraction.reviewed",
            entity_type="menu_extraction_job",
            entity_id=job.id,
            metadata={"item_count": item_count, "needs_review_count": needs_review_count},
        )
        await self.db.commit()
        await invalidate_restaurant_analytics(
            restaurant_id, sections=["overview", "extractions", "activity"]
        )
        refreshed = await self.extraction_repo.get_job(restaurant_id, job.id)
        return ExtractionJobResponse.model_validate(refreshed)

    async def commit_to_draft_menu(
        self,
        restaurant_id: uuid.UUID,
        job_id: uuid.UUID,
        user_id: uuid.UUID,
        *,
        override_menu_name: str | None = None,
    ) -> ExtractionCommitResponse:
        job = await self.extraction_repo.get_job(restaurant_id, job_id)
        if job is None or job.result is None:
            raise NotFoundError("Extraction result not found.")
        if job.status == ExtractionJobStatus.COMPLETED:
            raise ConflictError("This extraction job has already been imported.")

        draft = ExtractedMenuDocument.model_validate(job.result.validated_draft)
        if not draft.categories:
            raise AppException("EMPTY_DRAFT", "Cannot create a menu with zero categories.", 400)

        # Ensure every item has a valid non-null price before committing
        for cat in draft.categories:
            for item in cat.items:
                if item.price is None:
                    raise AppException(
                        "MISSING_ITEM_PRICE",
                        f"Item '{item.name}' in category '{cat.name}' is missing a price. Please enter a price or remove it before importing.",
                        422,
                    )

        restaurant = await self.restaurant_repo.get_by_id(restaurant_id)
        fallback_currency = restaurant.currency if restaurant else "USD"
        currency = (draft.currency or fallback_currency).upper()
        menu_name = (
            override_menu_name
            or job.target_menu_name
            or draft.menu_name
            or f"Imported Menu {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M')}"
        ).strip()

        if await self.menu_repo.get_menu_by_name(restaurant_id, menu_name):
            raise ConflictError(f"A menu named '{menu_name}' already exists.")

        menu = Menu(
            restaurant_id=restaurant_id,
            name=menu_name,
            description="Imported from AI menu extraction",
            currency=currency,
            status=MenuStatus.DRAFT,
        )
        self.db.add(menu)
        await self.db.flush()

        categories_created = 0
        items_created = 0
        variants_created = 0

        for cat_idx, cat_draft in enumerate(draft.categories):
            category = MenuCategory(
                restaurant_id=restaurant_id,
                menu_id=menu.id,
                name=cat_draft.name.strip(),
                display_order=cat_idx,
            )
            self.db.add(category)
            await self.db.flush()
            categories_created += 1

            for item_idx, item_draft in enumerate(cat_draft.items):
                item = MenuItem(
                    restaurant_id=restaurant_id,
                    menu_id=menu.id,
                    category_id=category.id,
                    name=item_draft.name.strip(),
                    description=item_draft.description,
                    price=item_draft.price,
                    currency=currency,
                    dietary_label=item_draft.dietary_label,
                    is_available=True,
                    display_order=item_idx,
                )
                self.db.add(item)
                await self.db.flush()
                items_created += 1

                for var_idx, var_draft in enumerate(item_draft.variants):
                    self.db.add(
                        MenuVariant(
                            restaurant_id=restaurant_id,
                            menu_item_id=item.id,
                            name=var_draft.name.strip(),
                            price=var_draft.price,
                            is_available=True,
                            display_order=var_idx,
                        )
                    )
                    variants_created += 1

        job.status = ExtractionJobStatus.COMPLETED
        job.approved_menu_id = menu.id

        await self.audit_repo.create_log(
            actor_user_id=user_id,
            restaurant_id=restaurant_id,
            action="extraction.committed",
            entity_type="menu",
            entity_id=menu.id,
            metadata={
                "job_id": str(job.id),
                "categories_created": categories_created,
                "items_created": items_created,
                "variants_created": variants_created,
            },
        )
        await self.db.commit()
        await invalidate_restaurant_analytics(restaurant_id)

        return ExtractionCommitResponse(
            job_id=job.id,
            menu_id=menu.id,
            menu_name=menu.name,
            status=menu.status.value,
            categories_created=categories_created,
            items_created=items_created,
            variants_created=variants_created,
        )

    async def get_authorized_file(
        self,
        restaurant_id: uuid.UUID,
        job_id: uuid.UUID,
        file_id: uuid.UUID,
    ) -> tuple[MenuImage, bytes]:
        image = await self.extraction_repo.get_image(restaurant_id, job_id, file_id)
        if image is None:
            raise NotFoundError("Menu image not found.")
        data = await self.storage.read_bytes(image.storage_key)
        return image, data
