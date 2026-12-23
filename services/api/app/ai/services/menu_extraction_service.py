from dataclasses import dataclass
from app.ai.exceptions import GroqProviderError
from app.ai.providers.groq_provider import GroqProvider
from app.ai.schemas.extraction import (
    ExtractedMenuCategory,
    ExtractedMenuDocument,
    ExtractedMenuItem,
    ExtractionBatchResult,
    ExtractionWarning,
)
from app.ai.usage import TokenUsageSummary


@dataclass
class MultiPageExtractionOutcome:
    document: ExtractedMenuDocument
    raw_batches: list[dict[str, object]]
    batch_results: list[ExtractionBatchResult]
    token_usage: TokenUsageSummary
    completed_batches: int
    total_batches: int


def merge_extracted_documents(
    docs: list[ExtractedMenuDocument],
) -> ExtractedMenuDocument:
    """Deterministically merge multi-batch extraction results while flagging duplicates and missing prices."""
    menu_name: str | None = None
    currency: str | None = None
    categories_by_key: dict[str, ExtractedMenuCategory] = {}
    ordered_keys: list[str] = []
    warnings: list[ExtractionWarning] = []
    seen_items_per_category: dict[str, set[str]] = {}

    for doc in docs:
        if menu_name is None and doc.menu_name:
            menu_name = doc.menu_name
        if currency is None and doc.currency:
            currency = doc.currency
        warnings.extend(doc.warnings)

        for cat in doc.categories:
            cat_key = cat.name.strip().lower()
            if cat_key not in categories_by_key:
                categories_by_key[cat_key] = ExtractedMenuCategory(
                    name=cat.name.strip(),
                    page_number=cat.page_number,
                    items=[],
                )
                ordered_keys.append(cat_key)
                seen_items_per_category[cat_key] = set()

            target_cat = categories_by_key[cat_key]
            seen_names = seen_items_per_category[cat_key]

            for item in cat.items:
                flags = list(item.review_flags)
                needs_review = item.needs_review

                if item.price is None:
                    needs_review = True
                    if "PRICE_UNREADABLE" not in flags:
                        flags.append("PRICE_UNREADABLE")

                norm_item = item.name.strip().lower()
                if norm_item in seen_names:
                    needs_review = True
                    if "DUPLICATE_CANDIDATE" not in flags:
                        flags.append("DUPLICATE_CANDIDATE")
                else:
                    seen_names.add(norm_item)

                target_cat.items.append(
                    ExtractedMenuItem(
                        name=item.name.strip(),
                        description=item.description,
                        price=item.price,
                        currency=item.currency or currency,
                        dietary_label=item.dietary_label,
                        variants=item.variants,
                        page_number=item.page_number,
                        needs_review=needs_review,
                        review_flags=flags,
                    )
                )

    return ExtractedMenuDocument(
        menu_name=menu_name,
        currency=currency,
        categories=[categories_by_key[k] for k in ordered_keys],
        warnings=warnings,
    )


class MenuExtractionService:
    def __init__(self, provider: GroqProvider, batch_size: int = 3) -> None:
        self.provider = provider
        self.batch_size = max(1, min(batch_size, 3))

    async def extract_pages(
        self,
        pages: list[tuple[int, bytes, str]],
        *,
        restaurant_name: str | None = None,
    ) -> MultiPageExtractionOutcome:
        chunks = [
            pages[i : i + self.batch_size]
            for i in range(0, len(pages), self.batch_size)
        ]
        extracted_docs: list[ExtractedMenuDocument] = []
        raw_batches: list[dict[str, object]] = []
        batch_results: list[ExtractionBatchResult] = []
        total_usage = TokenUsageSummary()

        known_menu_name: str | None = None
        known_currency: str | None = None
        completed = 0

        for idx, chunk in enumerate(chunks):
            page_nums = [p[0] for p in chunk]
            try:
                doc, raw_json, usage = await self.provider.extract_menu_from_images(
                    chunk,
                    restaurant_name=restaurant_name,
                    known_menu_name=known_menu_name,
                    known_currency=known_currency,
                )
                extracted_docs.append(doc)
                raw_batches.append({"batch_index": idx, "pages": page_nums, "raw": raw_json})
                total_usage.add(usage.prompt_tokens, usage.completion_tokens, usage.total_tokens)
                completed += 1

                if known_menu_name is None and doc.menu_name:
                    known_menu_name = doc.menu_name
                if known_currency is None and doc.currency:
                    known_currency = doc.currency

                batch_results.append(
                    ExtractionBatchResult(
                        batch_index=idx,
                        page_numbers=page_nums,
                        status="SUCCEEDED",
                        prompt_tokens=usage.prompt_tokens,
                        completion_tokens=usage.completion_tokens,
                        total_tokens=usage.total_tokens,
                    )
                )
            except GroqProviderError as exc:
                batch_results.append(
                    ExtractionBatchResult(
                        batch_index=idx,
                        page_numbers=page_nums,
                        status="FAILED",
                        error_code=exc.code,
                        error_message=exc.message,
                    )
                )

        merged = merge_extracted_documents(extracted_docs)
        for br in batch_results:
            if br.status == "FAILED":
                merged.warnings.append(
                    ExtractionWarning(
                        code=br.error_code or "BATCH_FAILED",
                        message=f"Pages {br.page_numbers} failed: {br.error_message}",
                        page_number=br.page_numbers[0] if br.page_numbers else None,
                    )
                )

        return MultiPageExtractionOutcome(
            document=merged,
            raw_batches=raw_batches,
            batch_results=batch_results,
            token_usage=total_usage,
            completed_batches=completed,
            total_batches=len(chunks),
        )
