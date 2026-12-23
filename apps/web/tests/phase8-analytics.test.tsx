import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import AnalyticsPage from "@/app/(dashboard)/analytics/page";
import * as analyticsApi from "@/lib/analytics/api";

const mockUseActiveRestaurant = vi.fn();

vi.mock("@/hooks/use-active-restaurant", () => ({
  useActiveRestaurant: () => mockUseActiveRestaurant(),
}));

vi.mock("recharts", () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="recharts-container">{children}</div>
  ),
  BarChart: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  PieChart: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Bar: () => <div />,
  Pie: () => <div />,
  Cell: () => <div />,
  CartesianGrid: () => <div />,
  XAxis: () => <div />,
  YAxis: () => <div />,
  Tooltip: () => <div />,
}));

describe("Phase 8 AnalyticsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders empty onboarding prompt when no active restaurant is selected", () => {
    mockUseActiveRestaurant.mockReturnValue({
      activeRestaurant: null,
      isLoading: false,
    });
    render(<AnalyticsPage />);
    expect(
      screen.getByText(/Select or create a restaurant/i),
    ).toBeInTheDocument();
  });

  it("renders database-backed KPI cards and activity for active restaurant", async () => {
    mockUseActiveRestaurant.mockReturnValue({
      activeRestaurant: {
        id: "rest-1",
        name: "Bistro Alpha",
        currency: "USD",
        timezone: "UTC",
      },
      isLoading: false,
    });

    vi.spyOn(analyticsApi, "getAnalyticsOverview").mockResolvedValue({
      restaurant_id: "rest-1",
      restaurant_name: "Bistro Alpha",
      accessible_restaurants_count: 1,
      member_count: 2,
      total_menus: 3,
      draft_menus: 1,
      published_menus: 2,
      archived_menus: 0,
      total_categories: 4,
      total_items: 25,
      available_items: 20,
      unavailable_items: 5,
      items_without_description: 2,
      items_missing_or_invalid_price: 0,
      average_items_per_menu: 8.33,
      total_extraction_jobs: 2,
      jobs_requiring_review: 1,
      pending_approvals: 1,
      executed_approvals: 3,
      price_summaries: [
        {
          currency: "USD",
          item_count: 25,
          min_price: 6.5,
          max_price: 34.0,
          avg_price: 16.2,
        },
      ],
      meta: {
        start_date: null,
        end_date: null,
        menu_status: null,
        category_id: null,
        currency: null,
        cache_hit: true,
      },
    });
    vi.spyOn(analyticsApi, "getCategoryAnalytics").mockResolvedValue({
      restaurant_id: "rest-1",
      total_categories: 1,
      categories: [
        {
          category_id: "cat-1",
          category_name: "Mains",
          menu_id: "menu-1",
          menu_name: "Dinner",
          total_items: 25,
          available_items: 20,
          unavailable_items: 5,
          items_without_description: 2,
        },
      ],
      total_count: 1,
      limit: 50,
      offset: 0,
      meta: {
        start_date: null,
        end_date: null,
        menu_status: null,
        category_id: null,
        currency: null,
        cache_hit: false,
      },
    });
    vi.spyOn(analyticsApi, "getItemAnalytics").mockResolvedValue({
      restaurant_id: "rest-1",
      total_items: 25,
      available_items: 20,
      unavailable_items: 5,
      availability_rate_percent: 80,
      items_without_description: 2,
      items_missing_or_invalid_price: 0,
      dietary_breakdown: [{ dietary_label: "vegetarian", item_count: 12 }],
      price_summaries: [],
      meta: {
        start_date: null,
        end_date: null,
        menu_status: null,
        category_id: null,
        currency: null,
        cache_hit: false,
      },
    });
    vi.spyOn(analyticsApi, "getPriceDistribution").mockResolvedValue({
      restaurant_id: "rest-1",
      summaries: [
        {
          currency: "USD",
          item_count: 25,
          min_price: 6.5,
          max_price: 34.0,
          avg_price: 16.2,
        },
      ],
      buckets: [
        {
          currency: "USD",
          bucket_label: "10 - 24.99",
          min_inclusive: 10,
          max_exclusive: 25,
          item_count: 18,
        },
      ],
      meta: {
        start_date: null,
        end_date: null,
        menu_status: null,
        category_id: null,
        currency: null,
        cache_hit: false,
      },
    });
    vi.spyOn(analyticsApi, "getExtractionAnalytics").mockResolvedValue({
      restaurant_id: "rest-1",
      total_jobs: 2,
      completed_jobs: 1,
      failed_jobs: 0,
      partially_completed_jobs: 0,
      pending_jobs: 0,
      needs_review_jobs: 1,
      average_processing_seconds: 4.2,
      recent_jobs: [],
      meta: {
        start_date: null,
        end_date: null,
        menu_status: null,
        category_id: null,
        currency: null,
        cache_hit: false,
      },
    });
    vi.spyOn(analyticsApi, "getApprovalAnalytics").mockResolvedValue({
      restaurant_id: "rest-1",
      total_requests: 4,
      pending_requests: 1,
      approved_requests: 0,
      rejected_requests: 0,
      expired_requests: 0,
      executed_operations: 3,
      failed_executions: 0,
      recent_approvals: [],
      meta: {
        start_date: null,
        end_date: null,
        menu_status: null,
        category_id: null,
        currency: null,
        cache_hit: false,
      },
    });
    vi.spyOn(analyticsApi, "getActivityAnalytics").mockResolvedValue({
      restaurant_id: "rest-1",
      events: [
        {
          event_id: "ev-1",
          event_type: "menu.created",
          entity_type: "menu",
          entity_id: "menu-1",
          summary: "menu.created (menu)",
          created_at: "2026-12-23T12:00:00Z",
          metadata: {},
        },
      ],
      total_count: 1,
      limit: 20,
      offset: 0,
      meta: {
        start_date: null,
        end_date: null,
        menu_status: null,
        category_id: null,
        currency: null,
        cache_hit: false,
      },
    });

    render(<AnalyticsPage />);

    await waitFor(() => {
      expect(screen.getByText("Operational Analytics")).toBeInTheDocument();
      expect(screen.getByText("Cached")).toBeInTheDocument();
      expect(screen.getByText("25")).toBeInTheDocument();
      expect(screen.getByText("menu.created (menu)")).toBeInTheDocument();
    });
  });
});
