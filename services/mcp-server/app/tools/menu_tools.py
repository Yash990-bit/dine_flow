from decimal import Decimal
from typing import Any
from mcp.server.fastmcp import FastMCP
from app.schemas.menu import (
    CheckDuplicateItemsInput,
    CreateMenuDraftInput,
    GetExistingMenuInput,
    GetMenuCategoriesInput,
    GetMenuItemDetailsInput,
    GetMenuSummaryInput,
    SearchMenuItemsInput,
    UpdateMenuItemInput,
)
from app.services.backend_client import BackendClient


def register_menu_tools(mcp: FastMCP, client: BackendClient) -> None:
    @mcp.tool(
        name="get_existing_menu",
        description="Read-only: Retrieve existing menus, categories, and food items for the active restaurant.",
    )
    async def get_existing_menu(
        menu_id: str | None = None,
        include_unavailable: bool = True,
    ) -> dict[str, Any]:
        args = GetExistingMenuInput(menu_id=menu_id, include_unavailable=include_unavailable)
        return await client.request(
            "GET",
            "/internal/mcp/menus",
            params={"menu_id": args.menu_id, "include_unavailable": args.include_unavailable},
        )

    @mcp.tool(
        name="search_menu_items",
        description="Read-only: Search menu items by keyword, category, and availability with pagination.",
    )
    async def search_menu_items(
        query: str = "",
        category_id: str | None = None,
        is_available: bool | None = None,
        page: int = 1,
        page_size: int = 25,
    ) -> dict[str, Any]:
        args = SearchMenuItemsInput(
            query=query,
            category_id=category_id,
            is_available=is_available,
            page=page,
            page_size=page_size,
        )
        return await client.request(
            "GET",
            "/internal/mcp/items/search",
            params=args.model_dump(exclude_none=True),
        )

    @mcp.tool(
        name="get_menu_categories",
        description="Read-only: Retrieve menu categories and item counts for the active restaurant.",
    )
    async def get_menu_categories(menu_id: str | None = None) -> dict[str, Any]:
        args = GetMenuCategoriesInput(menu_id=menu_id)
        return await client.request(
            "GET",
            "/internal/mcp/categories",
            params={"menu_id": args.menu_id},
        )

    @mcp.tool(
        name="check_duplicate_items",
        description="Read-only: Check candidate dish names against existing restaurant menu items for duplicates.",
    )
    async def check_duplicate_items(
        candidate_names: list[str],
        menu_id: str | None = None,
    ) -> dict[str, Any]:
        args = CheckDuplicateItemsInput(candidate_names=candidate_names, menu_id=menu_id)
        return await client.request(
            "POST",
            "/internal/mcp/items/check-duplicates",
            json_body=args.model_dump(exclude_none=True),
        )

    @mcp.tool(
        name="create_menu_draft",
        description="Write (OWNER/MANAGER + explicit approval grant required): Create a new DRAFT menu with categories, items, and variants.",
    )
    async def create_menu_draft(
        name: str,
        categories: list[dict[str, Any]],
        currency: str = "USD",
        description: str | None = None,
    ) -> dict[str, Any]:
        args = CreateMenuDraftInput(
            name=name,
            description=description,
            currency=currency,
            categories=categories,  # type: ignore[arg-type]
        )
        return await client.request(
            "POST",
            "/internal/mcp/menus/draft",
            json_body=args.model_dump(mode="json"),
        )

    @mcp.tool(
        name="update_menu_item",
        description="Write (OWNER/MANAGER + explicit approval grant required): Update an existing menu item's name, description, price, availability, or dietary label.",
    )
    async def update_menu_item(
        item_id: str,
        name: str | None = None,
        description: str | None = None,
        price: Decimal | None = None,
        is_available: bool | None = None,
        dietary_label: str | None = None,
    ) -> dict[str, Any]:
        args = UpdateMenuItemInput(
            item_id=item_id,
            name=name,
            description=description,
            price=price,
            is_available=is_available,
            dietary_label=dietary_label,  # type: ignore[arg-type]
        )
        body = args.model_dump(mode="json", exclude={"item_id"}, exclude_none=True)
        return await client.request(
            "PATCH",
            f"/internal/mcp/items/{args.item_id}",
            json_body=body,
        )

    @mcp.tool(
        name="get_menu_item_details",
        description="Read-only: Retrieve full details and variants for a specific menu item in the active restaurant.",
    )
    async def get_menu_item_details(item_id: str) -> dict[str, Any]:
        args = GetMenuItemDetailsInput(item_id=item_id)
        return await client.request("GET", f"/internal/mcp/items/{args.item_id}")

    @mcp.tool(
        name="get_menu_summary",
        description="Read-only: Retrieve structured summary counts for menus in the active restaurant.",
    )
    async def get_menu_summary(menu_id: str | None = None) -> dict[str, Any]:
        args = GetMenuSummaryInput(menu_id=menu_id)
        return await client.request(
            "GET",
            "/internal/mcp/menus/summary",
            params={"menu_id": args.menu_id},
        )
