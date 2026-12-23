from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import JSONResponse, Response
from app.config import MCPSettings


class OriginAndSizeMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, settings: MCPSettings) -> None:  # type: ignore[no-untyped-def]
        super().__init__(app)
        self.settings = settings

    async def dispatch(
        self,
        request: Request,
        call_next: RequestResponseEndpoint,
    ) -> Response:
        origin = request.headers.get("origin")
        if origin is not None and origin not in self.settings.mcp_allowed_origins:
            return JSONResponse(
                status_code=403,
                content={"error": {"code": "FORBIDDEN_ORIGIN", "message": "Origin not allowed."}},
            )

        content_length = request.headers.get("content-length")
        if content_length is not None:
            try:
                if int(content_length) > self.settings.mcp_max_body_bytes:
                    return JSONResponse(
                        status_code=413,
                        content={"error": {"code": "PAYLOAD_TOO_LARGE", "message": "Request body exceeds limit."}},
                    )
            except ValueError:
                return JSONResponse(
                    status_code=400,
                    content={"error": {"code": "INVALID_HEADER", "message": "Invalid Content-Length header."}},
                )

        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response
