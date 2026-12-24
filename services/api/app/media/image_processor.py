from dataclasses import dataclass
from io import BytesIO
from PIL import Image, ImageOps, UnidentifiedImageError
from fastapi import status
from app.core.exceptions import AppException

# Decompression bomb protection (~25 MP cap)
Image.MAX_IMAGE_PIXELS = 25_000_000

ALLOWED_IMAGE_SIGNATURES: dict[str, str] = {
    "JPEG": "image/jpeg",
    "PNG": "image/png",
    "WEBP": "image/webp",
    "AVIF": "image/avif",
    "GIF": "image/gif",
    "BMP": "image/bmp",
}

MAX_GROQ_DIMENSION = 2048
MAX_GROQ_PROCESSED_BYTES = 2_800_000  # Leaves safe headroom under 4MB base64 limit


@dataclass(frozen=True)
class ProcessedImage:
    original_bytes: bytes
    processed_bytes: bytes
    mime_type: str
    processed_mime_type: str
    width: int
    height: int


def detect_image_mime_from_bytes(data: bytes) -> str | None:
    if len(data) < 12:
        return None
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    if data[4:12] in (b"ftypavif", b"ftypavis"):
        return "image/avif"
    if data[:6] in (b"GIF87a", b"GIF89a"):
        return "image/gif"
    if data[:2] == b"BM":
        return "image/bmp"
    return None


def validate_and_process_image(
    data: bytes,
    *,
    max_file_size_bytes: int,
) -> ProcessedImage:
    if not data:
        raise AppException("EMPTY_FILE", "Uploaded file is empty.", status.HTTP_400_BAD_REQUEST)
    if len(data) > max_file_size_bytes:
        raise AppException(
            "FILE_TOO_LARGE",
            f"File exceeds maximum allowed size of {max_file_size_bytes // (1024 * 1024)} MB.",
            status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
        )

    detected_mime = detect_image_mime_from_bytes(data)
    if detected_mime is None:
        raise AppException(
            "UNSUPPORTED_MEDIA_TYPE",
            "Unsupported or invalid image signature. Allowed formats: JPEG, PNG, WebP.",
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
        )

    try:
        with Image.open(BytesIO(data)) as img:
            img.verify()
        with Image.open(BytesIO(data)) as img:
            fmt = (img.format or "").upper()
            if fmt not in ALLOWED_IMAGE_SIGNATURES:
                raise AppException(
                    "UNSUPPORTED_MEDIA_TYPE",
                    "Unsupported image format.",
                    status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                )
            transposed = ImageOps.exif_transpose(img)
            width, height = transposed.size
            if width < 32 or height < 32:
                raise AppException(
                    "IMAGE_TOO_SMALL",
                    "Image dimensions are too small to read menu text.",
                    status.HTTP_400_BAD_REQUEST,
                )

            # Resize conservatively to preserve small menu prices & descriptions
            working = transposed
            if max(width, height) > MAX_GROQ_DIMENSION:
                working = transposed.copy()
                working.thumbnail((MAX_GROQ_DIMENSION, MAX_GROQ_DIMENSION), Image.Resampling.LANCZOS)

            if working.mode not in ("RGB", "L"):
                working = working.convert("RGB")

            out_buf = BytesIO()
            quality = 90
            working.save(out_buf, format="JPEG", quality=quality, optimize=True)
            processed = out_buf.getvalue()

            while len(processed) > MAX_GROQ_PROCESSED_BYTES and quality > 65:
                quality -= 10
                out_buf = BytesIO()
                working.save(out_buf, format="JPEG", quality=quality, optimize=True)
                processed = out_buf.getvalue()

            return ProcessedImage(
                original_bytes=data,
                processed_bytes=processed,
                mime_type=detected_mime,
                processed_mime_type="image/jpeg",
                width=width,
                height=height,
            )
    except AppException:
        raise
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError) as exc:
        raise AppException(
            "CORRUPT_IMAGE",
            "Image file is corrupted or unreadable.",
            status.HTTP_400_BAD_REQUEST,
        ) from exc
