import asyncio
import base64
import json
import logging
from typing import Any, TypeVar
from groq import (
    APIConnectionError,
    APIStatusError,
    APITimeoutError,
    AsyncGroq,
    AuthenticationError,
    BadRequestError,
    RateLimitError,
)
from pydantic import BaseModel, ValidationError
from app.ai.exceptions import (
    GroqAuthError,
    GroqInvalidOutputError,
    GroqProviderError,
    GroqRateLimitError,
    GroqTimeoutError,
)
from app.ai.prompts.menu_extraction import (
    MENU_EXTRACTION_SYSTEM_PROMPT,
    PROMPT_VERSION,
    build_batch_user_prompt,
)
from app.ai.schemas.extraction import ExtractedMenuDocument
from app.ai.usage import TokenUsageSummary
from app.core.config import Settings

logger = logging.getLogger("dineflow.ai.groq")
TModel = TypeVar("TModel", bound=BaseModel)


def encode_image_data_url(image_bytes: bytes, mime_type: str) -> str:
    b64 = base64.b64encode(image_bytes).decode("ascii")
    return f"data:{mime_type};base64,{b64}"


def _build_json_schema_response_format() -> dict[str, Any]:
    return {
        "type": "json_schema",
        "json_schema": {
            "name": "menu_extraction_document",
            "strict": True,
            "schema": ExtractedMenuDocument.model_json_schema(),
        },
    }


class GroqProvider:
    """Centralized Groq Vision & Chat provider for DineFlow AI."""

    def __init__(self, settings: Settings, client: AsyncGroq | None = None) -> None:
        self.settings = settings
        self._client = client

    def _get_client(self) -> AsyncGroq:
        if self._client is not None:
            return self._client
        if not self.settings.groq_api_key:
            raise GroqAuthError("GROQ_API_KEY is not configured on the server.")
        self._client = AsyncGroq(
            api_key=self.settings.groq_api_key,
            timeout=float(self.settings.groq_timeout_seconds),
            max_retries=0,  # We manage bounded retries explicitly
        )
        return self._client

    async def extract_menu_from_images(
        self,
        images: list[tuple[int, bytes, str]],
        *,
        restaurant_name: str | None = None,
        known_menu_name: str | None = None,
        known_currency: str | None = None,
    ) -> tuple[ExtractedMenuDocument, dict[str, Any], TokenUsageSummary]:
        if not images:
            raise GroqProviderError("NO_IMAGES", "No images provided for extraction.")
        if len(images) > self.settings.menu_image_batch_size:
            raise GroqProviderError(
                "BATCH_SIZE_EXCEEDED",
                f"Batch exceeds maximum of {self.settings.menu_image_batch_size} images per request.",
            )

        page_numbers = [page_num for page_num, _, _ in images]
        user_content: list[dict[str, Any]] = [
            {
                "type": "text",
                "text": build_batch_user_prompt(
                    page_numbers=page_numbers,
                    restaurant_name=restaurant_name,
                    known_menu_name=known_menu_name,
                    known_currency=known_currency,
                ),
            }
        ]
        for _, img_bytes, mime_type in images:
            user_content.append(
                {
                    "type": "image_url",
                    "image_url": {"url": encode_image_data_url(img_bytes, mime_type)},
                }
            )

        messages: list[dict[str, Any]] = [
            {"role": "system", "content": MENU_EXTRACTION_SYSTEM_PROMPT},
            {"role": "user", "content": user_content},
        ]

        client = self._get_client()
        model_id = self.settings.groq_vision_model
        use_json_schema = True
        last_error: Exception | None = None

        attempt = 0
        while attempt <= self.settings.groq_max_retries:
            response_format: dict[str, Any] = (
                _build_json_schema_response_format()
                if use_json_schema
                else {"type": "json_object"}
            )
            try:
                completion = await client.chat.completions.create(
                    model=model_id,
                    messages=messages,  # type: ignore[arg-type]
                    temperature=0,
                    response_format=response_format,  # type: ignore[arg-type]
                )
                content = completion.choices[0].message.content if completion.choices else None
                if not content:
                    raise GroqInvalidOutputError("Model returned an empty response.")

                try:
                    raw_json = json.loads(content)
                except json.JSONDecodeError as exc:
                    raise GroqInvalidOutputError("Model returned malformed JSON.") from exc

                try:
                    parsed = ExtractedMenuDocument.model_validate(raw_json)
                except ValidationError as exc:
                    raise GroqInvalidOutputError(
                        f"Model output failed schema validation: {exc.error_count()} error(s)."
                    ) from exc

                usage = TokenUsageSummary()
                if completion.usage:
                    usage.add(
                        completion.usage.prompt_tokens or 0,
                        completion.usage.completion_tokens or 0,
                        completion.usage.total_tokens or 0,
                    )

                logger.info(
                    "groq_vision_success model=%s prompt_version=%s pages=%s total_tokens=%s",
                    model_id,
                    PROMPT_VERSION,
                    page_numbers,
                    usage.total_tokens,
                )
                return parsed, raw_json, usage

            except AuthenticationError as exc:
                raise GroqAuthError("Groq API authentication failed.") from exc
            except BadRequestError as exc:
                # Fallback once from json_schema to json_object if schema mode is rejected
                if use_json_schema and any(
                    k in str(exc).lower()
                    for k in ("json_schema", "json schema", "response_format")
                ):
                    logger.warning("groq_json_schema_unsupported_fallback_to_json_object")
                    use_json_schema = False
                    continue
                raise GroqProviderError("AI_BAD_REQUEST", "AI request was rejected by provider.") from exc
            except RateLimitError as exc:
                last_error = exc
                retry_after = None
                if getattr(exc, "response", None) is not None:
                    ra_header = exc.response.headers.get("retry-after")
                    if ra_header:
                        try:
                            retry_after = float(ra_header)
                        except ValueError:
                            retry_after = None
                if attempt >= self.settings.groq_max_retries:
                    raise GroqRateLimitError(retry_after_seconds=retry_after) from exc
                delay = retry_after if retry_after is not None else min(2**attempt, 16)
                attempt += 1
                await asyncio.sleep(delay)
            except (APITimeoutError, APIConnectionError) as exc:
                last_error = exc
                if attempt >= self.settings.groq_max_retries:
                    raise GroqTimeoutError() from exc
                delay = min(2**attempt, 8)
                attempt += 1
                await asyncio.sleep(delay)
            except APIStatusError as exc:
                last_error = exc
                if exc.status_code in (500, 502, 503, 504) and attempt < self.settings.groq_max_retries:
                    delay = min(2**attempt, 8)
                    attempt += 1
                    await asyncio.sleep(delay)
                    continue
                raise GroqProviderError(
                    f"AI_PROVIDER_{exc.status_code}",
                    "AI provider is temporarily unavailable.",
                    retryable=exc.status_code >= 500,
                ) from exc

        raise GroqProviderError("AI_FAILED", f"AI extraction failed: {last_error}")

    async def chat_completion(
        self,
        messages: list[dict[str, Any]],
        *,
        temperature: float = 0.2,
        response_schema: type[TModel] | None = None,
    ) -> tuple[str | TModel, TokenUsageSummary]:
        client = self._get_client()
        model_id = self.settings.groq_chat_model
        use_json_schema = response_schema is not None
        attempt = 0

        while attempt <= self.settings.groq_max_retries:
            kwargs: dict[str, Any] = {
                "model": model_id,
                "messages": messages,
                "temperature": temperature,
            }
            if response_schema is not None:
                kwargs["response_format"] = (
                    {
                        "type": "json_schema",
                        "json_schema": {
                            "name": response_schema.__name__.lower(),
                            "strict": True,
                            "schema": response_schema.model_json_schema(),
                        },
                    }
                    if use_json_schema
                    else {"type": "json_object"}
                )

            try:
                completion = await client.chat.completions.create(**kwargs)
                content = completion.choices[0].message.content if completion.choices else None
                if not content:
                    raise GroqInvalidOutputError("Chat model returned an empty response.")

                usage = TokenUsageSummary()
                if completion.usage:
                    usage.add(
                        completion.usage.prompt_tokens or 0,
                        completion.usage.completion_tokens or 0,
                        completion.usage.total_tokens or 0,
                    )

                if response_schema is not None:
                    try:
                        parsed = response_schema.model_validate_json(content)
                        return parsed, usage
                    except ValidationError as exc:
                        raise GroqInvalidOutputError(
                            f"Structured chat output failed validation: {exc.error_count()} error(s)."
                        ) from exc

                return content, usage

            except AuthenticationError as exc:
                raise GroqAuthError("Groq API authentication failed.") from exc
            except BadRequestError as exc:
                if (
                    response_schema is not None
                    and use_json_schema
                    and any(
                        k in str(exc).lower()
                        for k in ("json_schema", "json schema", "response_format")
                    )
                ):
                    use_json_schema = False
                    continue
                raise GroqProviderError("AI_BAD_REQUEST", "Chat request rejected by provider.") from exc
            except RateLimitError as exc:
                if attempt >= self.settings.groq_max_retries:
                    raise GroqRateLimitError() from exc
                attempt += 1
                await asyncio.sleep(min(2**attempt, 8))
            except (APITimeoutError, APIConnectionError) as exc:
                if attempt >= self.settings.groq_max_retries:
                    raise GroqTimeoutError() from exc
                attempt += 1
                await asyncio.sleep(min(2**attempt, 8))
            except APIStatusError as exc:
                if exc.status_code in (500, 502, 503, 504) and attempt < self.settings.groq_max_retries:
                    attempt += 1
                    await asyncio.sleep(min(2**attempt, 8))
                    continue
                raise GroqProviderError(
                    f"AI_PROVIDER_{exc.status_code}",
                    "AI provider is temporarily unavailable.",
                    retryable=exc.status_code >= 500,
                ) from exc

        raise GroqProviderError("AI_FAILED", "Chat completion failed after retries.")
