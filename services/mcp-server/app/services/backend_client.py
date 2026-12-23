from typing import Any
import httpx
from app.auth.context import get_current_mcp_context
from app.config import MCPSettings


class BackendServiceError(Exception):
    def __init__(self, status_code: int, code: str, message: str) -> None:
        self.status_code = status_code
        self.code = code
        self.message = message
        super().__init__(f"{code}: {message}")


class BackendClient:
    """HTTP client forwarding verified scoped context to FastAPI internal endpoints."""

    def __init__(
        self,
        settings: MCPSettings,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.settings = settings
        self._transport = transport

    async def request(
        self,
        method: str,
        path: str,
        *,
        params: dict[str, Any] | None = None,
        json_body: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        ctx = get_current_mcp_context()
        headers = {
            "X-DineFlow-Scoped-Token": ctx.raw_scoped_token,
            "X-Request-ID": ctx.request_id,
        }
        if ctx.approval_grant_token:
            headers["X-DineFlow-Approval-Grant"] = ctx.approval_grant_token

        base = self.settings.mcp_service_api_url.rstrip("/")
        url = f"{base}/{path.lstrip('/')}"

        async with httpx.AsyncClient(
            transport=self._transport,
            timeout=float(self.settings.mcp_request_timeout_seconds),
        ) as client:
            resp = await client.request(
                method=method,
                url=url,
                params={k: v for k, v in (params or {}).items() if v is not None},
                json=json_body,
                headers=headers,
            )

        if resp.status_code >= 400:
            try:
                err = resp.json().get("error", {})
                raise BackendServiceError(
                    resp.status_code,
                    err.get("code", "BACKEND_ERROR"),
                    err.get("message", "Backend operation failed."),
                )
            except ValueError as exc:
                raise BackendServiceError(
                    resp.status_code,
                    "BACKEND_ERROR",
                    f"Backend returned status {resp.status_code}.",
                ) from exc

        return resp.json()  # type: ignore[no-any-return]
