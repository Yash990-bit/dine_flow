export interface AnalyticsFilterMeta {
  start_date: string | null;
  end_date: string | null;
  menu_status: string | null;
  category_id: string | null;
  currency: string | null;
  cache_hit: boolean;
}

export interface CurrencyPriceSummary {
  currency: string;
  item_count: number;
  min_price: number | null;
  max_price: number | null;
  avg_price: number | null;
}

export interface PriceBucket {
  currency: string;
  bucket_label: string;
  min_inclusive: number;
  max_exclusive: number | null;
  item_count: number;
}

export interface AnalyticsOverview {
  restaurant_id: string;
  restaurant_name: string;
  accessible_restaurants_count: number;
  member_count: number | null;
  total_menus: number;
  draft_menus: number;
  published_menus: number;
  archived_menus: number;
  total_categories: number;
  total_items: number;
  available_items: number;
  unavailable_items: number;
  items_without_description: number;
  items_missing_or_invalid_price: number;
  average_items_per_menu: number;
  total_extraction_jobs: number;
  jobs_requiring_review: number;
  pending_approvals: number;
  executed_approvals: number;
  price_summaries: CurrencyPriceSummary[];
  meta: AnalyticsFilterMeta;
}

export interface CategoryDistributionRow {
  category_id: string;
  category_name: string;
  menu_id: string;
  menu_name: string;
  total_items: number;
  available_items: number;
  unavailable_items: number;
  items_without_description: number;
}

export interface CategoryAnalytics {
  restaurant_id: string;
  total_categories: number;
  categories: CategoryDistributionRow[];
  total_count: number;
  limit: number;
  offset: number;
  meta: AnalyticsFilterMeta;
}

export interface DietaryCountRow {
  dietary_label: string;
  item_count: number;
}

export interface ItemAnalytics {
  restaurant_id: string;
  total_items: number;
  available_items: number;
  unavailable_items: number;
  availability_rate_percent: number;
  items_without_description: number;
  items_missing_or_invalid_price: number;
  dietary_breakdown: DietaryCountRow[];
  price_summaries: CurrencyPriceSummary[];
  meta: AnalyticsFilterMeta;
}

export interface PriceDistribution {
  restaurant_id: string;
  summaries: CurrencyPriceSummary[];
  buckets: PriceBucket[];
  meta: AnalyticsFilterMeta;
}

export interface ExtractionAnalytics {
  restaurant_id: string;
  total_jobs: number;
  completed_jobs: number;
  failed_jobs: number;
  partially_completed_jobs: number;
  pending_jobs: number;
  needs_review_jobs: number;
  average_processing_seconds: number | null;
  recent_jobs: Array<{
    id: string;
    status: string;
    target_menu_name: string | null;
    page_count: number;
    created_at: string;
    processing_duration_seconds: number | null;
  }>;
  meta: AnalyticsFilterMeta;
}

export interface ApprovalAnalytics {
  restaurant_id: string;
  total_requests: number;
  pending_requests: number;
  approved_requests: number;
  rejected_requests: number;
  expired_requests: number;
  executed_operations: number;
  failed_executions: number;
  recent_approvals: Array<{
    id: string;
    operation_type: string;
    mcp_tool_name: string;
    status: string;
    risk_level: string;
    human_readable_summary: string;
    created_at: string;
  }>;
  meta: AnalyticsFilterMeta;
}

export interface OperationalActivityEvent {
  event_id: string;
  event_type: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  created_at: string;
  metadata: Record<string, unknown>;
}

export interface ActivityAnalytics {
  restaurant_id: string;
  events: OperationalActivityEvent[];
  total_count: number;
  limit: number;
  offset: number;
  meta: AnalyticsFilterMeta;
}
