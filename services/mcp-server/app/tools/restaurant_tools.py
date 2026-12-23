from typing import Any
from mcp.server.fastmcp import FastMCP
from app.schemas.restaurant import (
    GetRestaurantInput,
    ListRestaurantsInput,
    UpdateRestaurantDetailsInput,
)
from app.services.backend_client import BackendClient


def register_restaurant_tools(mcp: FastMCP, client: BackendClient) -> None:
    @mcp.tool(
        name="get_restaurant",
        description="Read-only: Retrieve profile, cuisine type, currency, and role for the active restaurant.",
    )
    async def get_restaurant(include_settings: bool = True) -> dict[str, Any]:
        GetRestaurantInput(include_settings=include_settings)
        return await client.request("GET", "/internal/mcp/restaurant")

    @mcp.tool(
        name="list_restaurants",
        description="Read-only: List restaurants accessible to the authenticated user with optional search and pagination.",
    )
    async def list_restaurants(
        page: int = 1,
        page_size: int = 25,
        search: str | None = None,
    ) -> dict[str, Any]:
        args = ListRestaurantsInput(page=page, page_size=page_size, search=search)
        return await client.request(
            "GET",
            "/internal/mcp/restaurants",
            params={"page": args.page, "page_size": args.page_size, "search": args.search},
        )

    @mcp.tool(
        name="update_restaurant_details",
        description="Write (OWNER + explicit approval grant required): Update restaurant name, description, cuisine, contact, or address.",
    )
    async def update_restaurant_details(
        name: str | None = None,
        description: str | None = None,
        cuisine_type: str | None = None,
        email: str | None = None,
        phone: str | None = None,
        address_line1: str | None = None,
        city: str | None = None,
    ) -> dict[str, Any]:
        args = UpdateRestaurantDetailsInput(
            name=name,
            description=description,
            cuisine_type=cuisine_type,
            email=email,
            phone=phone,
            address_line1=address_line1,
            city=city,
        )
        body = args.model_dump(exclude_none=True)
        return await client.request("PATCH", "/internal/mcp/restaurant", json_body=body)
