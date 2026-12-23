from io import BytesIO
from pathlib import Path
import pypdfium2 as pdfium
import pytest
from PIL import Image
from app.core.exceptions import AppException
from app.media.image_processor import validate_and_process_image
from app.media.pdf_processor import render_pdf_to_images
from app.storage.local import LocalStorageProvider


def _make_image_bytes(fmt: str, size: tuple[int, int] = (200, 200)) -> bytes:
    buf = BytesIO()
    Image.new("RGB", size, color=(240, 240, 240)).save(buf, format=fmt)
    return buf.getvalue()


def _make_pdf_bytes(num_pages: int = 2) -> bytes:
    doc = pdfium.PdfDocument.new()
    for _ in range(num_pages):
        doc.new_page(300, 400)
    buf = BytesIO()
    doc.save(buf)
    doc.close()
    return buf.getvalue()


@pytest.mark.parametrize("fmt,expected_mime", [("JPEG", "image/jpeg"), ("PNG", "image/png"), ("WEBP", "image/webp")])
def test_validate_supported_images(fmt: str, expected_mime: str) -> None:
    raw = _make_image_bytes(fmt)
    processed = validate_and_process_image(raw, max_file_size_bytes=5 * 1024 * 1024)
    assert processed.mime_type == expected_mime
    assert processed.width == 200


def test_reject_fake_mime_corrupt_and_oversized_images() -> None:
    with pytest.raises(AppException) as exc1:
        validate_and_process_image(b"not-an-image-bytes", max_file_size_bytes=1024 * 1024)
    assert exc1.value.status_code == 415

    with pytest.raises(AppException) as exc2:
        validate_and_process_image(b"\xff\xd8\xff\xe0corrupt-jpeg", max_file_size_bytes=1024 * 1024)
    assert exc2.value.status_code == 400

    with pytest.raises(AppException) as exc3:
        validate_and_process_image(_make_image_bytes("PNG"), max_file_size_bytes=10)
    assert exc3.value.status_code == 413


def test_pdf_rendering_and_limits() -> None:
    pdf_bytes = _make_pdf_bytes(2)
    pages = render_pdf_to_images(pdf_bytes, max_file_size_bytes=5 * 1024 * 1024, max_pages=5)
    assert len(pages) == 2

    with pytest.raises(AppException) as exc_pages:
        render_pdf_to_images(pdf_bytes, max_file_size_bytes=5 * 1024 * 1024, max_pages=1)
    assert exc_pages.value.code == "PDF_PAGE_LIMIT_EXCEEDED"

    with pytest.raises(AppException) as exc_corrupt:
        render_pdf_to_images(b"%PDF-1.4\ncorrupt", max_file_size_bytes=5 * 1024 * 1024, max_pages=5)
    assert exc_corrupt.value.code == "CORRUPT_PDF"


@pytest.mark.asyncio
async def test_local_storage_prevents_path_traversal(tmp_path: Path) -> None:
    storage = LocalStorageProvider(str(tmp_path))
    key = await storage.save_bytes("rest/job/img.jpg", b"abc")
    assert await storage.read_bytes(key) == b"abc"

    with pytest.raises(AppException):
        await storage.save_bytes("../../etc/passwd", b"bad")
