# DineFlow AI — Phase 4 Implementation Summary

## 1. Architecture & Groq Integration
- **Fixed Model**: `qwen/qwen3.8-27b` via `AsyncGroq` (`groq==1.7.0`), centralized in `services/api/app/core/config.py` (`GROQ_VISION_MODEL`, `GROQ_CHAT_MODEL`) and `services/api/app/ai/providers/groq_provider.py`.
- **Vision Request Format**: Base64-encoded data URIs (`data:image/jpeg;base64,...`) with `response_format={"type": "json_schema", "strict": True}` and automatic single-request fallback to `{"type": "json_object"}` if schema mode is rejected.
- **Error Handling & Retries**: Bounded exponential backoff + `Retry-After` on `429`, timeouts, and `5xx` errors; fail-fast on `401` (`GroqAuthError`) and malformed JSON/schema (`GroqInvalidOutputError`). `GROQ_API_KEY` is strictly server-side and never logged.

## 2. Image & PDF Processing Pipeline
- **Images (`app/media/image_processor.py`)**: Magic-byte validation (JPEG, PNG, WebP), `Image.MAX_IMAGE_PIXELS` decompression-bomb protection, EXIF orientation correction, conservative resizing (`<= 2048px`, `< 2.8 MB` processed JPEG for Groq's 4 MB base64 limit) while preserving original uploads for review.
- **PDFs (`app/media/pdf_processor.py`)**: `%PDF-` signature validation, page-count cap (`MENU_MAX_PDF_PAGES=15`), and `pypdfium2` page rendering to PNG -> `image_processor` in original page order.
- **Private Storage (`app/storage/local.py`)**: `StorageProvider` abstraction storing files outside `apps/web/public` with UUID keys and path-traversal protection.

## 3. Multi-Page Batching, Prompts & Schemas
- **Batching (`app/ai/services/menu_extraction_service.py`)**: Splits pages into batches of `MENU_IMAGE_BATCH_SIZE=3` (Groq's 3-image-per-request limit), preserves `known_menu_name` and `known_currency` across batches, merges deterministically, flags `PRICE_UNREADABLE` and `DUPLICATE_CANDIDATE`, and preserves succeeded batches on partial failure (`PARTIALLY_COMPLETED`).
- **Prompt (`app/ai/prompts/menu_extraction.py`)**: Versioned (`v1.0.0`) anti-hallucination & prompt-injection-resistant system prompt.
- **Schemas (`app/ai/schemas/extraction.py`)**: `ExtractedMenuDocument`, `ExtractedMenuCategory`, `ExtractedMenuItem`, `ExtractedMenuVariant`, `ExtractionWarning`, `ExtractionBatchResult` with `Decimal` price validation and `extra="forbid"`.

## 4. Background Worker, Database & APIs
- **Worker (`app/workers/extraction_worker.py`)**: Redis-backed **ARQ** worker (`worker` service in `docker-compose.yml`).
- **Database (`app/models/extraction.py` + `0003_phase4_menu_extractions.py`)**: `menu_extraction_jobs`, `menu_images`, `menu_extraction_results`.
- **API Endpoints (`app/api/v1/endpoints/extractions.py`)**:
  - `POST /api/v1/restaurants/{id}/menu-extractions` (`202 Accepted`)
  - `GET /api/v1/restaurants/{id}/menu-extractions`
  - `GET /api/v1/restaurants/{id}/menu-extractions/{job_id}`
  - `POST /api/v1/restaurants/{id}/menu-extractions/{job_id}/retry` (`202 Accepted`)
  - `GET /api/v1/restaurants/{id}/menu-extractions/{job_id}/files/{file_id}` (authenticated streaming)
  - `PATCH /api/v1/restaurants/{id}/menu-extractions/{job_id}/review`
  - `POST /api/v1/restaurants/{id}/menu-extractions/{job_id}/commit` (transactional `DRAFT` menu creation)

## 5. Frontend Upload & Review UI
- `/menus/import` — Drag-and-drop multi-image & PDF upload with previews, ordering, and validation.
- `/menu-extractions` — Job history with status badges and retry controls.
- `/menu-extractions/[jobId]` — Live polling, split-pane page viewer + editable categories/items/prices/dietary labels, warning badges, Save Review, and transactional Create Draft Menu.

## 6. Actual Test & Evaluation Results
- **Backend Pytest**: `uv run pytest -v` -> **20 passed in 2.23s** (using mocked Groq client, `sqlite+aiosqlite`, and `fakeredis`).
- **Alembic Offline DDL**: `uv run alembic upgrade head --sql` -> **Passed** (`0001` -> `0002` -> `0003`).
- **AI Evaluation (`evals/menu_extraction_eval.py --mode schema-check`)**: **2/2** ground-truth fixtures validated cleanly (`schema_valid=True`).
- **Frontend**: `pnpm typecheck` (0 errors), `pnpm lint` (0 errors), `pnpm test` (5 files, 10 tests passed), `pnpm build` (14/14 routes built).

## 7. Known Limitations & Pending Live Verification
- `GROQ_API_KEY` was unset during Phase 4, so live Groq `qwen/qwen3.8-27b` inference was **not** executed (provider tests used mocked `AsyncGroq` responses).
- Docker daemon was stopped locally, so live PostgreSQL 16, Redis 7, and ARQ worker execution remain **pending**.
