import { apiFetch } from "@/lib/api/client";
import type {
  CategoryFormInput,
  ItemFormInput,
  MenuFormInput,
  VariantFormInput,
} from "@/lib/menu/schemas";
import type {
  Menu,
  MenuCategory,
  MenuItem,
  MenuStatus,
  MenuVariant,
  PaginatedResponse,
} from "@/types/restaurant";

export async function listMenus(
  restaurantId: string,
  params: {
    search?: string;
    status?: MenuStatus | "";
    page?: number;
    pageSize?: number;
  } = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<Menu>> {
  const qs = new URLSearchParams();
  if (params.search) qs.set("search", params.search);
  if (params.status) qs.set("status", params.status);
  qs.set("page", String(params.page ?? 1));
  qs.set("page_size", String(params.pageSize ?? 25));

  return apiFetch<PaginatedResponse<Menu>>(
    `/restaurants/${restaurantId}/menus?${qs.toString()}`,
    { method: "GET", signal },
  );
}

export async function createMenu(
  restaurantId: string,
  input: MenuFormInput,
): Promise<Menu> {
  return apiFetch<Menu>(`/restaurants/${restaurantId}/menus`, {
    method: "POST",
    body: {
      name: input.name,
      description: input.description || null,
      currency: input.currency,
    },
  });
}

export async function getMenu(
  restaurantId: string,
  menuId: string,
  signal?: AbortSignal,
): Promise<Menu> {
  return apiFetch<Menu>(`/restaurants/${restaurantId}/menus/${menuId}`, {
    method: "GET",
    signal,
  });
}

export async function updateMenu(
  restaurantId: string,
  menuId: string,
  body: Partial<{ name: string; description: string | null; status: MenuStatus }>,
): Promise<Menu> {
  return apiFetch<Menu>(`/restaurants/${restaurantId}/menus/${menuId}`, {
    method: "PATCH",
    body,
  });
}

export async function archiveMenu(
  restaurantId: string,
  menuId: string,
): Promise<void> {
  return apiFetch<void>(`/restaurants/${restaurantId}/menus/${menuId}`, {
    method: "DELETE",
  });
}

export async function listCategories(
  restaurantId: string,
  menuId: string,
  signal?: AbortSignal,
): Promise<MenuCategory[]> {
  return apiFetch<MenuCategory[]>(
    `/restaurants/${restaurantId}/menus/${menuId}/categories`,
    { method: "GET", signal },
  );
}

export async function createCategory(
  restaurantId: string,
  menuId: string,
  input: CategoryFormInput,
  displayOrder = 0,
): Promise<MenuCategory> {
  return apiFetch<MenuCategory>(
    `/restaurants/${restaurantId}/menus/${menuId}/categories`,
    {
      method: "POST",
      body: {
        name: input.name,
        description: input.description || null,
        display_order: displayOrder,
      },
    },
  );
}

export async function reorderCategories(
  restaurantId: string,
  menuId: string,
  orderedCategoryIds: string[],
): Promise<MenuCategory[]> {
  return apiFetch<MenuCategory[]>(
    `/restaurants/${restaurantId}/menus/${menuId}/categories/reorder`,
    {
      method: "PUT",
      body: { ordered_category_ids: orderedCategoryIds },
    },
  );
}

export async function deleteCategory(
  restaurantId: string,
  menuId: string,
  categoryId: string,
): Promise<void> {
  return apiFetch<void>(
    `/restaurants/${restaurantId}/menus/${menuId}/categories/${categoryId}`,
    { method: "DELETE" },
  );
}

export async function listItems(
  restaurantId: string,
  menuId: string,
  params: {
    search?: string;
    categoryId?: string;
    isAvailable?: boolean | null;
    page?: number;
    pageSize?: number;
  } = {},
  signal?: AbortSignal,
): Promise<PaginatedResponse<MenuItem>> {
  const qs = new URLSearchParams();
  if (params.search) qs.set("search", params.search);
  if (params.categoryId) qs.set("category_id", params.categoryId);
  if (params.isAvailable !== undefined && params.isAvailable !== null) {
    qs.set("is_available", String(params.isAvailable));
  }
  qs.set("page", String(params.page ?? 1));
  qs.set("page_size", String(params.pageSize ?? 25));

  return apiFetch<PaginatedResponse<MenuItem>>(
    `/restaurants/${restaurantId}/menus/${menuId}/items?${qs.toString()}`,
    { method: "GET", signal },
  );
}

export async function createItem(
  restaurantId: string,
  menuId: string,
  input: ItemFormInput,
): Promise<MenuItem> {
  return apiFetch<MenuItem>(
    `/restaurants/${restaurantId}/menus/${menuId}/items`,
    {
      method: "POST",
      body: {
        ...input,
        description: input.description || null,
      },
    },
  );
}

export async function updateItem(
  restaurantId: string,
  menuId: string,
  itemId: string,
  input: Partial<ItemFormInput>,
): Promise<MenuItem> {
  return apiFetch<MenuItem>(
    `/restaurants/${restaurantId}/menus/${menuId}/items/${itemId}`,
    {
      method: "PATCH",
      body: {
        ...input,
        description:
          input.description !== undefined ? input.description || null : undefined,
      },
    },
  );
}

export async function setItemAvailability(
  restaurantId: string,
  menuId: string,
  itemId: string,
  isAvailable: boolean,
): Promise<MenuItem> {
  return apiFetch<MenuItem>(
    `/restaurants/${restaurantId}/menus/${menuId}/items/${itemId}/availability`,
    {
      method: "PATCH",
      body: { is_available: isAvailable },
    },
  );
}

export async function deleteItem(
  restaurantId: string,
  menuId: string,
  itemId: string,
): Promise<void> {
  return apiFetch<void>(
    `/restaurants/${restaurantId}/menus/${menuId}/items/${itemId}`,
    { method: "DELETE" },
  );
}

export async function createVariant(
  restaurantId: string,
  menuId: string,
  itemId: string,
  input: VariantFormInput,
): Promise<MenuVariant> {
  return apiFetch<MenuVariant>(
    `/restaurants/${restaurantId}/menus/${menuId}/items/${itemId}/variants`,
    { method: "POST", body: input },
  );
}

export async function deleteVariant(
  restaurantId: string,
  menuId: string,
  itemId: string,
  variantId: string,
): Promise<void> {
  return apiFetch<void>(
    `/restaurants/${restaurantId}/menus/${menuId}/items/${itemId}/variants/${variantId}`,
    { method: "DELETE" },
  );
}
