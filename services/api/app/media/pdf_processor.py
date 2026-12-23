from io import BytesIO
import pypdfium2 as pdfium
from fastapi import status
from app.core.exceptions import AppException
from app.media.image_processor import ProcessedImage, validate_and_process_image


def is_pdf_signature(data: bytes) -> bool:
    return len(data) >= 5 and data[:5] == b"%PDF-"


def render_pdf_to_images(
    data: bytes,
    *,
    max_file_size_bytes: int,
    max_pages: int,
    render_scale: float = 2.0,
) -> list[ProcessedImage]:
    if not data:
        raise AppException("EMPTY_FILE", "Uploaded PDF is empty.", status.HTTP_400_BAD_REQUEST)
    if len(data) > max_file_size_bytes:
        raise AppException(
            "FILE_TOO_LARGE",
            f"PDF exceeds maximum allowed size of {max_file_size_bytes // (1024 * 1024)} MB.",
            status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
        )
    if not is_pdf_signature(data):
        raise AppException(
            "INVALID_PDF",
            "Invalid PDF file signature.",
            status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
        )

    try:
        doc = pdfium.PdfDocument(data)
    except Exception as exc:
        raise AppException(
            "CORRUPT_PDF",
            "PDF document is corrupted or cannot be opened.",
            status.HTTP_400_BAD_REQUEST,
        ) from exc

    try:
        page_count = len(doc)
        if page_count == 0:
            raise AppException("EMPTY_PDF", "PDF contains zero pages.", status.HTTP_400_BAD_REQUEST)
        if page_count > max_pages:
            raise AppException(
                "PDF_PAGE_LIMIT_EXCEEDED",
                f"PDF has {page_count} pages, exceeding the limit of {max_pages} pages.",
                status.HTTP_400_BAD_REQUEST,
            )

        rendered: list[ProcessedImage] = []
        for idx in range(page_count):
            page = doc[idx]
            bitmap = page.render(scale=render_scale)
            pil_image = bitmap.to_pil()
            buf = BytesIO()
            pil_image.save(buf, format="PNG")
            png_bytes = buf.getvalue()
            processed = validate_and_process_image(
                png_bytes,
                max_file_size_bytes=max_file_size_bytes,
            )
            rendered.append(processed)
            page.close()
        return rendered
    finally:
        doc.close()
