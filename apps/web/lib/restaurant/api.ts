import { apiFetch } from "@/lib/api/client";
import type { RestaurantFormInput } from "@/lib/restaurant/schemas";
import type {
  PaginatedResponse,
  Restaurant,
  RestaurantOverview,
} from "@/types/restaurant";

function cleanOptionalFields(input: RestaurantFormInput) {
  return {
    ...input,
    description: input.description || null,
    cuisine_type: input.cuisine_type || null,
    email: input.email || null,
    phone: input.phone || null,
    address_line1: input.address_line1 || null,
    city: input.city || null,
    state: input.state || null,
    postal_code: input.postal_code || null,
    country: input.country || null,
  };
}

export async function listRestaurants(
  page = 1,
  pageSize = 50,
  signal?: AbortSignal,
): Promise<PaginatedResponse<Restaurant>> {
  return apiFetch<PaginatedResponse<Restaurant>>(
    `/restaurants?page=${page}&page_size=${pageSize}`,
    { method: "GET", signal },
  );
}

export async function createRestaurant(
  input: RestaurantFormInput,
): Promise<Restaurant> {
  return apiFetch<Restaurant>("/restaurants", {
    method: "POST",
    body: cleanOptionalFields(input),
  });
}

export async function updateRestaurant(
  restaurantId: string,
  input: Partial<RestaurantFormInput>,
): Promise<Restaurant> {
  return apiFetch<Restaurant>(`/restaurants/${restaurantId}`, {
    method: "PATCH",
    body: input,
  });
}

export async function getRestaurantOverview(
  restaurantId: string,
  signal?: AbortSignal,
): Promise<RestaurantOverview> {
  return apiFetch<RestaurantOverview>(`/restaurants/${restaurantId}/overview`, {
    method: "GET",
    signal,
  });
}
