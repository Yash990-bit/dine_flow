from contextlib import asynccontextmanager
import httpx
from mcp.server.fastmcp import FastMCP
from mcp.server.transport_security import TransportSecuritySettings
from starlette.applications import Starlette
from starlette.requests import Request
from starlette.responses import JSONResponse
from starlette.routing import Mount, Route
from app.config import MCPSettings, get_mcp_settings
from app.logging.logger import configure_mcp_logging
from app.middleware.origin_validation import OriginAndSizeMiddleware
from app.middleware.request_context import MCPAuthContextMiddleware
from app.services.backend_client import BackendClient
from app.tools.analytics_tools import register_analytics_tools
from app.tools.menu_tools import register_menu_tools
from app.tools.restaurant_tools import register_restaurant_tools


async def health_live(_: Request) -> JSONResponse:
    return JSONResponse({"status": "ok", "service": "dineflow-mcp-server"})


async def health_ready(_: Request) -> JSONResponse:
    return JSONResponse({"status": "ready", "service": "dineflow-mcp-server"})


def create_mcp_server(
    settings: MCPSettings | None = None,
    *,
    backend_transport: httpx.AsyncBaseTransport | None = None,
) -> Starlette:
    cfg = settings or get_mcp_settings()
    configure_mcp_logging(cfg.log_level)

    transport_security = TransportSecuritySettings(
        enable_dns_rebinding_protection=True,
        allowed_hosts=[
            "localhost:*",
            "127.0.0.1:*",
            "mcp-server:*",
            "mcp.local",
            "*.onrender.com",
        ],
        allowed_origins=cfg.mcp_allowed_origins,
    )
    mcp = FastMCP(
        "dineflow-mcp-server",
        stateless_http=True,
        transport_security=transport_security,
    )
    backend_client = BackendClient(cfg, transport=backend_transport)

    register_restaurant_tools(mcp, backend_client)
    register_menu_tools(mcp, backend_client)
    register_analytics_tools(mcp, backend_client)

    mcp_asgi = mcp.streamable_http_app()

    @asynccontextmanager
    async def lifespan(app: Starlette):
        async with mcp.session_manager.run():
            yield

    app = Starlette(
        routes=[
            Route("/health/live", health_live, methods=["GET"]),
            Route("/health/ready", health_ready, methods=["GET"]),
            Mount("/", app=mcp_asgi),
        ],
        lifespan=lifespan,
    )
    app.add_middleware(MCPAuthContextMiddleware, settings=cfg)
    app.add_middleware(OriginAndSizeMiddleware, settings=cfg)
    return app


app = create_mcp_server()
