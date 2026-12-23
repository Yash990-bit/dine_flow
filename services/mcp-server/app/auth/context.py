from contextvars import ContextVar, Token
from dataclasses import dataclass


@dataclass(frozen=True)
class ScopedAuthContext:
    user_id: str
    restaurant_id: str
    role: str
    scopes: tuple[str, ...]
    conversation_id: str
    execution_id: str
    request_id: str
    raw_scoped_token: str
    approval_grant_token: str | None = None


_mcp_auth_ctx: ContextVar[ScopedAuthContext | None] = ContextVar(
    "dineflow_mcp_auth_ctx",
    default=None,
)


def set_current_mcp_context(ctx: ScopedAuthContext) -> Token[ScopedAuthContext | None]:
    return _mcp_auth_ctx.set(ctx)


def reset_current_mcp_context(token: Token[ScopedAuthContext | None]) -> None:
    _mcp_auth_ctx.reset(token)


def get_current_mcp_context() -> ScopedAuthContext:
    ctx = _mcp_auth_ctx.get()
    if ctx is None:
        raise RuntimeError("UNAUTHORIZED: Missing request-scoped MCP authentication context.")
    return ctx
