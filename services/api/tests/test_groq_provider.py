import json
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock
import httpx
import pytest
from groq import APITimeoutError, AuthenticationError, BadRequestError, RateLimitError
from app.ai.exceptions import (
    GroqAuthError,
    GroqInvalidOutputError,
    GroqRateLimitError,
    GroqTimeoutError,
)
from app.ai.providers.groq_provider import GroqProvider
from app.core.config import Settings


def _mock_completion(payload: dict | str, prompt_tokens: int = 120, completion_tokens: int = 80):
    content = payload if isinstance(payload, str) else json.dumps(payload)
    return SimpleNamespace(
        choices=[SimpleNamespace(message=SimpleNamespace(content=content))],
        usage=SimpleNamespace(
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            total_tokens=prompt_tokens + completion_tokens,
        ),
    )


@pytest.mark.asyncio
async def test_groq_provider_extracts_valid_menu_and_uses_fixed_model() -> None:
    settings = Settings(groq_api_key="test-key", groq_vision_model="qwen/qwen3.8-27b", groq_max_retries=1)
    mock_create = AsyncMock(
        return_value=_mock_completion(
            {
                "menu_name": "Lunch Menu",
                "currency": "INR",
                "categories": [
                    {
                        "name": "Starters",
                        "page_number": 1,
                        "items": [
                            {
                                "name": "Paneer Tikka",
                                "description": None,
                                "price": "220.00",
                                "currency": "INR",
                                "dietary_label": "vegetarian",
                                "variants": [],
                                "page_number": 1,
                                "needs_review": False,
                                "review_flags": [],
                            }
                        ],
                    }
                ],
                "warnings": [],
            }
        )
    )
    mock_client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=mock_create)))
    provider = GroqProvider(settings, client=mock_client)  # type: ignore[arg-type]

    doc, _, usage = await provider.extract_menu_from_images([(1, b"fakeimg", "image/jpeg")])
    assert doc.menu_name == "Lunch Menu"
    assert doc.categories[0].items[0].name == "Paneer Tikka"
    assert usage.total_tokens == 200
    assert mock_create.call_args.kwargs["model"] == "qwen/qwen3.8-27b"


@pytest.mark.asyncio
async def test_groq_provider_falls_back_to_json_object_and_handles_invalid_json() -> None:
    settings = Settings(groq_api_key="test-key", groq_max_retries=0)
    req = httpx.Request("POST", "https://api.groq.com/openai/v1/chat/completions")
    resp = httpx.Response(400, request=req)
    bad_req = BadRequestError("json_schema not supported", response=resp, body=None)

    mock_create = AsyncMock(side_effect=[bad_req, _mock_completion("not-valid-json")])
    mock_client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=mock_create)))
    provider = GroqProvider(settings, client=mock_client)  # type: ignore[arg-type]

    with pytest.raises(GroqInvalidOutputError):
        await provider.extract_menu_from_images([(1, b"img", "image/jpeg")])
    assert mock_create.call_count == 2
    assert mock_create.call_args_list[1].kwargs["response_format"] == {"type": "json_object"}


@pytest.mark.asyncio
async def test_groq_provider_handles_auth_rate_limit_and_timeout() -> None:
    settings = Settings(groq_api_key="test-key", groq_max_retries=1)
    req = httpx.Request("POST", "https://api.groq.com/openai/v1/chat/completions")

    # Auth error fails fast without retry
    auth_err = AuthenticationError("invalid key", response=httpx.Response(401, request=req), body=None)
    client_auth = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=AsyncMock(side_effect=auth_err))))
    with pytest.raises(GroqAuthError):
        await GroqProvider(settings, client=client_auth).extract_menu_from_images([(1, b"img", "image/jpeg")])  # type: ignore[arg-type]

    # Rate limit exhausts retries
    rl_resp = httpx.Response(429, headers={"retry-after": "0.01"}, request=req)
    rl_err = RateLimitError("rate limited", response=rl_resp, body=None)
    client_rl = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=AsyncMock(side_effect=rl_err))))
    with pytest.raises(GroqRateLimitError):
        await GroqProvider(settings, client=client_rl).extract_menu_from_images([(1, b"img", "image/jpeg")])  # type: ignore[arg-type]

    # Timeout exhausts retries
    to_err = APITimeoutError(request=req)
    client_to = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=AsyncMock(side_effect=to_err))))
    with pytest.raises(GroqTimeoutError):
        await GroqProvider(settings, client=client_to).extract_menu_from_images([(1, b"img", "image/jpeg")])  # type: ignore[arg-type]
