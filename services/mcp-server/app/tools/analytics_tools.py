from typing import Any
from mcp.server.fastmcp import FastMCP
from app.schemas.analytics import (
    GetCategorySummaryInput,
    GetMenuStatisticsInput,
    GetRecentMenuActivityInput,
    GetRestaurantAnalyticsInput,
)
from app.services.backend_client import BackendClient


def register_analytics_tools(mcp: FastMCP, client: BackendClient) -> None:
    @mcp.tool(
        name="get_restaurant_analytics",
        description="Read-only: Retrieve database-backed restaurant KPIs (menus, categories, items, availability, pending extraction jobs).",
    )
    async def get_restaurant_analytics() -> dict[str, Any]:
        GetRestaurantAnalyticsInput()
        return await client.request("GET", "/internal/mcp/analytics/restaurant")

    @mcp.tool(
        name="get_category_summary",
        description="Read-only: Retrieve category-level item counts and availability breakdown.",
    )
    async def get_category_summary(menu_id: str | None = None) -> dict[str, Any]:
        args = GetCategorySummaryInput(menu_id=menu_id)
        return await client.request(
            "GET",
            "/internal/mcp/analytics/categories",
            params={"menu_id": args.menu_id},
        )

    @mcp.tool(
        name="get_menu_statistics",
        description="Read-only: Retrieve menu-level item counts and min/max/avg price statistics.",
    )
    async def get_menu_statistics(menu_id: str | None = None) -> dict[str, Any]:
        args = GetMenuStatisticsInput(menu_id=menu_id)
        return await client.request(
            "GET",
            "/internal/mcp/analytics/menu-stats",
            params={"menu_id": args.menu_id},
        )

    @mcp.tool(
        name="get_recent_menu_activity",
        description="Read-only: Retrieve recent menu-related audit events for the active restaurant.",
    )
    async def get_recent_menu_activity(limit: int = 15) -> dict[str, Any]:
        args = GetRecentMenuActivityInput(limit=limit)
        return await client.request(
            "GET",
            "/internal/mcp/analytics/activity",
            params={"limit": args.limit},
        )
