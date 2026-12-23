import { apiFetch } from "@/lib/api/client";
import type {
  ActivityAnalytics,
  AnalyticsOverview,
  ApprovalAnalytics,
  CategoryAnalytics,
  ExtractionAnalytics,
  ItemAnalytics,
  PriceDistribution,
} from "@/types/analytics";

export interface AnalyticsQueryFilters {
  startDate?: string;
  endDate?: string;
  menuStatus?: string;
  currency?: string;
}

function buildQuery(filters?: AnalyticsQueryFilters): string {
  if (!filters) return "";
  const params = new URLSearchParams();
  if (filters.startDate) params.set("start_date", filters.startDate);
  if (filters.endDate) params.set("end_date", filters.endDate);
  if (filters.menuStatus) params.set("menu_status", filters.menuStatus);
  if (filters.currency) params.set("currency", filters.currency);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function getAnalyticsOverview(
  restaurantId: string,
  filters?: AnalyticsQueryFilters,
  signal?: AbortSignal,
): Promise<AnalyticsOverview> {
  return apiFetch<AnalyticsOverview>(
    `/restaurants/${restaurantId}/analytics/overview${buildQuery(filters)}`,
    { signal },
  );
}

export function getCategoryAnalytics(
  restaurantId: string,
  filters?: AnalyticsQueryFilters,
  signal?: AbortSignal,
): Promise<CategoryAnalytics> {
  return apiFetch<CategoryAnalytics>(
    `/restaurants/${restaurantId}/analytics/categories${buildQuery(filters)}`,
    { signal },
  );
}

export function getItemAnalytics(
  restaurantId: string,
  filters?: AnalyticsQueryFilters,
  signal?: AbortSignal,
): Promise<ItemAnalytics> {
  return apiFetch<ItemAnalytics>(
    `/restaurants/${restaurantId}/analytics/items${buildQuery(filters)}`,
    { signal },
  );
}

export function getPriceDistribution(
  restaurantId: string,
  filters?: AnalyticsQueryFilters,
  signal?: AbortSignal,
): Promise<PriceDistribution> {
  return apiFetch<PriceDistribution>(
    `/restaurants/${restaurantId}/analytics/price-distribution${buildQuery(filters)}`,
    { signal },
  );
}

export function getExtractionAnalytics(
  restaurantId: string,
  filters?: AnalyticsQueryFilters,
  signal?: AbortSignal,
): Promise<ExtractionAnalytics> {
  return apiFetch<ExtractionAnalytics>(
    `/restaurants/${restaurantId}/analytics/extractions${buildQuery(filters)}`,
    { signal },
  );
}

export function getApprovalAnalytics(
  restaurantId: string,
  filters?: AnalyticsQueryFilters,
  signal?: AbortSignal,
): Promise<ApprovalAnalytics> {
  return apiFetch<ApprovalAnalytics>(
    `/restaurants/${restaurantId}/analytics/approvals${buildQuery(filters)}`,
    { signal },
  );
}

export function getActivityAnalytics(
  restaurantId: string,
  filters?: AnalyticsQueryFilters,
  signal?: AbortSignal,
): Promise<ActivityAnalytics> {
  return apiFetch<ActivityAnalytics>(
    `/restaurants/${restaurantId}/analytics/activity${buildQuery(filters)}`,
    { signal },
  );
}
