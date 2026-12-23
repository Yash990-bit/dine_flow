"""Optional live Groq API smoke test for qwen/qwen3.8-27b.

Usage:
    cd services/api
    GROQ_API_KEY=... uv run python -m scripts.smoke_test_groq
"""

from __future__ import annotations

import asyncio
from io import BytesIO
import sys

from PIL import Image, ImageDraw

from app.ai.providers.groq_provider import GroqProvider
from app.core.config import get_settings


def _make_sample_menu_png() -> bytes:
    img = Image.new("RGB", (600, 260), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.text((30, 30), "DINEFLOW CAFE", fill=(0, 0, 0))
    draw.text((30, 80), "STARTERS", fill=(0, 0, 0))
    draw.text((30, 120), "Tomato Soup - $7.50", fill=(0, 0, 0))
    draw.text((30, 160), "Garlic Bread - $5.00", fill=(0, 0, 0))
    buf = BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


async def main() -> int:
    settings = get_settings()
    if not settings.groq_api_key:
        print("GROQ_API_KEY is not set; live Groq smoke test cannot run.", file=sys.stderr)
        return 1

    provider = GroqProvider(settings)
    print(f"Running live Groq smoke test against model={settings.groq_chat_model}...")

    chat_res = await provider.chat_text(
        messages=[{"role": "user", "content": "Reply with exactly: OK"}],
        max_tokens=16,
    )
    print(f"Chat OK: text={chat_res.text!r} usage={chat_res.token_usage}")

    png_bytes = _make_sample_menu_png()
    vision_res = await provider.extract_menu_from_images(
        images=[(1, png_bytes, "image/png")],
        restaurant_name="DineFlow Cafe",
        target_menu_name="Sample Menu",
    )
    print(
        f"Vision OK: categories={len(vision_res.document.categories)} "
        f"usage={vision_res.token_usage}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
