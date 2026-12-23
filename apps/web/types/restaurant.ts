import type { MembershipRole } from "@/types/auth";

export interface PaginationMeta {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: PaginationMeta;
}

export interface Restaurant {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  cuisine_type: string | null;
  email: string | null;
  phone: string | null;
  address_line1: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string | null;
  currency: string;
  timezone: string;
  logo_key: string | null;
  is_active: boolean;
  role: MembershipRole | null;
  created_at: string;
  updated_at: string;
}

export interface RecentActivityItem {
  id: string;
  menu_id: string;
  name: string;
  price: string;
  currency: string;
  is_available: boolean;
  updated_at: string;
}

export interface RestaurantOverview {
  restaurant: Restaurant;
  total_menus: number;
  total_categories: number;
  total_items: number;
  available_items: number;
  recent_items: RecentActivityItem[];
}

export type MenuStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export type DietaryLabel =
  | "vegetarian"
  | "non_vegetarian"
  | "vegan"
  | "gluten_free"
  | "unknown";

export interface Menu {
  id: string;
  restaurant_id: string;
  name: string;
  description: string | null;
  currency: string;
  status: MenuStatus;
  is_active: boolean;
  sort_order: number;
  item_count: number;
  created_at: string;
  updated_at: string;
}

export interface MenuCategory {
  id: string;
  restaurant_id: string;
  menu_id: string;
  name: string;
  description: string | null;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface MenuVariant {
  id: string;
  restaurant_id: string;
  menu_item_id: string;
  name: string;
  price: string;
  is_available: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface MenuItem {
  id: string;
  restaurant_id: string;
  menu_id: string;
  category_id: string;
  name: string;
  description: string | null;
  price: string;
  currency: string;
  dietary_label: DietaryLabel;
  is_available: boolean;
  display_order: number;
  variants: MenuVariant[];
  created_at: string;
  updated_at: string;
}
