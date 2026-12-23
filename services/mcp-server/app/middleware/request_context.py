import asyncio
import logging
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import JSONResponse, Response
from app.auth.context import reset_current_mcp_context, set_current_mcp_context
from app.auth.token_validator import ScopedTokenValidator, TokenValidationError
from app.config import MCPSettings

logger = logging.getLogger("dineflow.mcp.auth")


class MCPAuthContextMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, settings: MCPSettings) -> None:  # type: ignore[no-untyped-def]
        super().__init__(app)
        self.validator = ScopedTokenValidator(settings)
        self.semaphore = asyncio.Semaphore(settings.mcp_max_concurrent_requests)

    async def dispatch(
        self,
        request: Request,
        call_next: RequestResponseEndpoint,
    ) -> Response:
        if request.url.path.startswith("/health/"):
            return await call_next(request)

        auth_header = request.headers.get("authorization", "")
        if not auth_header.startswith("Bearer "):
            return JSONResponse(
                status_code=401,
                content={"error": {"code": "UNAUTHORIZED", "message": "Missing Bearer scoped token."}},
            )

        token_str = auth_header[7:].strip()
        approval_grant = request.headers.get("x-dineflow-approval-grant")
        try:
            ctx = self.validator.validate(token_str, approval_grant_token=approval_grant)
        except TokenValidationError as exc:
            logger.warning("mcp_auth_rejected reason=%s", str(exc))
            return JSONResponse(
                status_code=401,
                content={"error": {"code": "UNAUTHORIZED", "message": str(exc)}},
            )

        token = set_current_mcp_context(ctx)
        try:
            async with self.semaphore:
                return await call_next(request)
        finally:
            reset_current_mcp_context(token)
