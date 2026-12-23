import json
import logging
from typing import Any
import httpx
from langchain_core.tools import BaseTool
from langchain_mcp_adapters.client import MultiServerMCPClient
from app.core.config import Settings
from app.core.exceptions import AppException

logger = logging.getLogger("dineflow.agent.mcp_client")

READ_ONLY_MCP_TOOLS = {
    "get_restaurant",
    "list_restaurants",
    "get_existing_menu",
    "search_menu_items",
    "get_menu_categories",
    "check_duplicate_items",
    "get_menu_item_details",
    "get_menu_summary",
    "get_restaurant_analytics",
    "get_category_summary",
    "get_menu_statistics",
    "get_recent_menu_activity",
}


class MCPServiceUnavailableError(AppException):
    def __init__(self, message: str = "MCP service is currently unavailable.") -> None:
        super().__init__("MCP_UNAVAILABLE", message, 503)


class DineFlowMCPClient:
    """Per-execution MCP Client connecting LangGraph to dineflow-mcp-server via Streamable HTTP."""

    def __init__(
        self,
        settings: Settings,
        scoped_token: str,
        *,
        allow_write_tools: bool = False,
        allowed_tool_names: set[str] | None = None,
        approval_grant_token: str | None = None,
        httpx_client_factory: Any = None,
    ) -> None:
        self.settings = settings
        self.scoped_token = scoped_token
        self.allow_write_tools = allow_write_tools
        self.allowed_tool_names = allowed_tool_names
        self.approval_grant_token = approval_grant_token
        self.httpx_client_factory = httpx_client_factory
        self._tools_by_name: dict[str, BaseTool] | None = None

    def _connection_config(self) -> dict[str, Any]:
        origin = (
            self.settings.mcp_allowed_origins[0]
            if self.settings.mcp_allowed_origins
            else "http://localhost:8000"
        )
        headers = {
            "Authorization": f"Bearer {self.scoped_token}",
            "Origin": origin,
        }
        if self.approval_grant_token:
            headers["X-DineFlow-Approval-Grant"] = self.approval_grant_token

        cfg: dict[str, Any] = {
            "dineflow": {
                "transport": "streamable_http",
                "url": self.settings.mcp_server_url,
                "headers": headers,
                "timeout": float(self.settings.mcp_request_timeout_seconds),
            }
        }
        if self.httpx_client_factory is not None:
            cfg["dineflow"]["httpx_client_factory"] = self.httpx_client_factory
        return cfg

    async def discover_tools(self) -> dict[str, BaseTool]:
        if self._tools_by_name is not None:
            return self._tools_by_name

        client = MultiServerMCPClient(self._connection_config())  # type: ignore[arg-type]
        try:
            tools = await client.get_tools()
        except (httpx.HTTPError, ConnectionError, TimeoutError, OSError) as exc:
            logger.error("mcp_discovery_failed error=%s", type(exc).__name__)
            raise MCPServiceUnavailableError() from exc
        except Exception as exc:
            logger.error("mcp_discovery_error error=%s", type(exc).__name__)
            raise MCPServiceUnavailableError("Failed to discover MCP tools.") from exc

        filtered: dict[str, BaseTool] = {}
        for tool in tools:
            if not self.allow_write_tools and tool.name not in READ_ONLY_MCP_TOOLS:
                continue
            if self.allowed_tool_names is not None and tool.name not in self.allowed_tool_names:
                continue
            filtered[tool.name] = tool

        self._tools_by_name = filtered
        return filtered

    async def call_tool(self, tool_name: str, arguments: dict[str, Any] | None = None) -> dict[str, Any]:
        tools = await self.discover_tools()
        tool = tools.get(tool_name)
        if tool is None:
            raise AppException("MCP_TOOL_NOT_PERMITTED", f"Tool '{tool_name}' is not available.", 403)

        try:
            raw_result = await tool.ainvoke(arguments or {})
        except Exception as exc:
            logger.error("mcp_tool_invocation_failed tool=%s error=%s", tool_name, type(exc).__name__)
            raise MCPServiceUnavailableError(f"MCP tool '{tool_name}' execution failed.") from exc

        if isinstance(raw_result, dict):
            return raw_result
        if isinstance(raw_result, str):
            try:
                return json.loads(raw_result)
            except json.JSONDecodeError:
                return {"raw": raw_result}
        if isinstance(raw_result, list) and raw_result and isinstance(raw_result[0], dict):
            text_part = raw_result[0].get("text")
            if isinstance(text_part, str):
                try:
                    return json.loads(text_part)
                except json.JSONDecodeError:
                    return {"raw": text_part}
        return {"result": raw_result}
