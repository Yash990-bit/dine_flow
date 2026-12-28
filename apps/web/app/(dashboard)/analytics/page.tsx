"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  FileText,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Store,
  UtensilsCrossed,
} from "lucide-react";
import { AuthCardWatercolor } from "@/components/auth/auth-card-watercolor";
import {
  CustomSelect,
  type CustomSelectOption,
} from "@/components/ui/custom-select";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useActiveRestaurant } from "@/hooks/use-active-restaurant";
import {
  getActivityAnalytics,
  getAnalyticsOverview,
  getApprovalAnalytics,
  getCategoryAnalytics,
  getExtractionAnalytics,
  getItemAnalytics,
  getPriceDistribution,
  type AnalyticsQueryFilters,
} from "@/lib/analytics/api";
import type {
  ActivityAnalytics,
  AnalyticsOverview,
  ApprovalAnalytics,
  CategoryAnalytics,
  ExtractionAnalytics,
  ItemAnalytics,
  PriceDistribution,
} from "@/types/analytics";

const STATUS_COLORS = ["#d97706", "#15803d", "#78716c"];

const DATE_RANGE_OPTIONS: CustomSelectOption[] = [
  { value: "all", label: "All time" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
];

const MENU_STATUS_OPTIONS: CustomSelectOption[] = [
  { value: "", label: "All menu statuses" },
  { value: "DRAFT", label: "Draft" },
  { value: "PUBLISHED", label: "Published" },
  { value: "ARCHIVED", label: "Archived" },
];

export default function AnalyticsPage() {
  const { activeRestaurant, isLoading: restLoading } = useActiveRestaurant();
  const [menuStatus, setMenuStatus] = useState<string>("");
  const [dateRange, setDateRange] = useState<"all" | "7d" | "30d">("all");
  const [selectedCurrency, setSelectedCurrency] = useState<string>("");

  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [categories, setCategories] = useState<CategoryAnalytics | null>(null);
  const [items, setItems] = useState<ItemAnalytics | null>(null);
  const [prices, setPrices] = useState<PriceDistribution | null>(null);
  const [extractions, setExtractions] = useState<ExtractionAnalytics | null>(null);
  const [approvals, setApprovals] = useState<ApprovalAnalytics | null>(null);
  const [activity, setActivity] = useState<ActivityAnalytics | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filters = useMemo<AnalyticsQueryFilters>(() => {
    const f: AnalyticsQueryFilters = {};
    if (menuStatus) f.menuStatus = menuStatus;
    if (selectedCurrency) f.currency = selectedCurrency;
    if (dateRange !== "all") {
      const days = dateRange === "7d" ? 7 : 30;
      f.startDate = new Date(Date.now() - days * 86_400_000).toISOString();
    }
    return f;
  }, [menuStatus, dateRange, selectedCurrency]);

  const loadAll = useCallback(
    async (signal?: AbortSignal) => {
      if (!activeRestaurant) return;
      try {
        setLoading(true);
        setError(null);
        const [ov, cat, it, pr, ex, ap, ac] = await Promise.all([
          getAnalyticsOverview(activeRestaurant.id, filters, signal),
          getCategoryAnalytics(activeRestaurant.id, filters, signal),
          getItemAnalytics(activeRestaurant.id, filters, signal),
          getPriceDistribution(activeRestaurant.id, filters, signal),
          getExtractionAnalytics(activeRestaurant.id, filters, signal),
          getApprovalAnalytics(activeRestaurant.id, filters, signal),
          getActivityAnalytics(activeRestaurant.id, filters, signal),
        ]);
        if (signal?.aborted) return;
        setOverview(ov);
        setCategories(cat);
        setItems(it);
        setPrices(pr);
        setExtractions(ex);
        setApprovals(ap);
        setActivity(ac);
      } catch (err) {
        if (!signal?.aborted) {
          setError(
            err instanceof Error ? err.message : "Failed to load analytics.",
          );
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [activeRestaurant, filters],
  );

  useEffect(() => {
    if (!activeRestaurant) return;
    const controller = new AbortController();
    void loadAll(controller.signal);
    return () => controller.abort();
  }, [activeRestaurant, loadAll]);

  if (restLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4">
        <div className="h-8 w-56 animate-pulse rounded bg-muted" />
        <div className="grid gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  if (!activeRestaurant) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Store className="h-5 w-5" />
          </div>
          <CardTitle>Select or create a restaurant</CardTitle>
          <CardDescription>
            Analytics are scoped to your active restaurant. Create or select a
            restaurant to inspect operational metrics.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/onboarding">
            <Button>Onboard restaurant</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const menuStatusChartData = overview
    ? [
        { name: "Draft", value: overview.draft_menus },
        { name: "Published", value: overview.published_menus },
        { name: "Archived", value: overview.archived_menus },
      ].filter((d) => d.value > 0)
    : [];

  const categoryChartData =
    categories?.categories.slice(0, 10).map((c) => ({
      name: c.category_name,
      available: c.available_items,
      unavailable: c.unavailable_items,
    })) ?? [];

  const availableCurrencies = prices?.summaries.map((s) => s.currency) ?? [];
  const activeCurrency =
    selectedCurrency || availableCurrencies[0] || activeRestaurant.currency;
  const priceBucketData =
    prices?.buckets
      .filter((b) => b.currency === activeCurrency)
      .map((b) => ({
        bucket: b.bucket_label,
        count: b.item_count,
      })) ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-8">
      {/* Editorial Watercolor Header */}
      <div className="relative rounded-2xl border border-border/80 bg-[#FFFEFC] p-5 shadow-[0_12px_34px_rgba(31,27,22,0.05)] sm:p-6">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <AuthCardWatercolor />
        </div>
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
              <Sparkles className="h-3 w-3" />
              Live metrics
            </span>
            <div className="mt-2 flex items-center gap-2.5">
              <h1 className="font-serif text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
                Operational Analytics
              </h1>
              {overview?.meta.cache_hit && (
                <Badge variant="secondary">Cached</Badge>
              )}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Live menu, AI import, and approval metrics for{" "}
              <span className="font-medium text-foreground">
                {activeRestaurant.name}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-36">
              <CustomSelect
                id="analytics-date-range"
                value={dateRange}
                options={DATE_RANGE_OPTIONS}
                onChange={(val) => setDateRange(val as "all" | "7d" | "30d")}
              />
            </div>

            <div className="w-44">
              <CustomSelect
                id="analytics-menu-status"
                value={menuStatus}
                options={MENU_STATUS_OPTIONS}
                onChange={(val) => setMenuStatus(val)}
              />
            </div>

            <Button
              variant="outline"
              size="sm"
              className="h-9 bg-card/95"
              onClick={() => void loadAll()}
              disabled={loading}
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="group border-border/80 bg-card shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs font-medium">
              <span>Menus</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <UtensilsCrossed className="h-3.5 w-3.5" />
              </span>
            </CardDescription>
            <CardTitle className="font-serif text-3xl font-medium tabular-nums">
              {overview?.total_menus ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {overview?.published_menus ?? 0} published &middot;{" "}
            {overview?.draft_menus ?? 0} draft &middot; avg{" "}
            {overview?.average_items_per_menu ?? 0} items/menu
          </CardContent>
        </Card>

        <Card className="group border-border/80 bg-card shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs font-medium">
              <span>Menu Items</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <BarChart3 className="h-3.5 w-3.5" />
              </span>
            </CardDescription>
            <CardTitle className="font-serif text-3xl font-medium tabular-nums">
              {overview?.total_items ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {overview?.available_items ?? 0} available &middot;{" "}
            {overview?.unavailable_items ?? 0} unavailable &middot;{" "}
            {overview?.items_without_description ?? 0} missing desc
          </CardContent>
        </Card>

        <Card className="group border-border/80 bg-card shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs font-medium">
              <span>AI Extractions</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <FileText className="h-3.5 w-3.5" />
              </span>
            </CardDescription>
            <CardTitle className="font-serif text-3xl font-medium tabular-nums">
              {extractions?.total_jobs ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {extractions?.completed_jobs ?? 0} completed &middot;{" "}
            {extractions?.needs_review_jobs ?? 0} needs review &middot;{" "}
            {extractions?.failed_jobs ?? 0} failed
          </CardContent>
        </Card>

        <Card className="group border-border/80 bg-card shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between text-xs font-medium">
              <span>Approvals</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <ShieldCheck className="h-3.5 w-3.5" />
              </span>
            </CardDescription>
            <CardTitle className="font-serif text-3xl font-medium tabular-nums">
              {approvals?.total_requests ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {approvals?.pending_requests ?? 0} pending &middot;{" "}
            {approvals?.executed_operations ?? 0} executed &middot;{" "}
            {approvals?.rejected_requests ?? 0} rejected
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 1 */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">
              Category Item Distribution
            </CardTitle>
            <CardDescription>
              Top categories by available vs. unavailable items (
              {categories?.total_categories ?? 0} total categories).
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {categoryChartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No category data available for the selected filters.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" fontSize={12} tickLine={false} />
                  <YAxis allowDecimals={false} fontSize={12} tickLine={false} />
                  <Tooltip />
                  <Bar
                    dataKey="available"
                    stackId="a"
                    fill="#15803d"
                    name="Available"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="unavailable"
                    stackId="a"
                    fill="#a8a29e"
                    name="Unavailable"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Menu Lifecycle Status</CardTitle>
            <CardDescription>
              Breakdown across Draft, Published, and Archived menus.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {menuStatusChartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No menus found.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={menuStatusChartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                  >
                    {menuStatusChartData.map((_, idx) => (
                      <Cell
                        key={idx}
                        fill={STATUS_COLORS[idx % STATUS_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2: Price Distribution (Currency-separated) & Item Quality */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                Price Distribution ({activeCurrency})
              </CardTitle>
              <CardDescription>
                Separated strictly by currency to avoid cross-currency mixing.
              </CardDescription>
            </div>
            {availableCurrencies.length > 1 && (
              <select
                aria-label="Currency filter"
                value={activeCurrency}
                onChange={(e) => setSelectedCurrency(e.target.value)}
                className="h-8 rounded-md border bg-background px-2 text-xs"
              >
                {availableCurrencies.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
          </CardHeader>
          <CardContent className="h-64">
            {priceBucketData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No priced items in {activeCurrency}.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={priceBucketData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="bucket" fontSize={12} tickLine={false} />
                  <YAxis allowDecimals={false} fontSize={12} tickLine={false} />
                  <Tooltip />
                  <Bar
                    dataKey="count"
                    fill="#c2410c"
                    name="Items"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Data Completeness &amp; Dietary Breakdown
            </CardTitle>
            <CardDescription>
              Availability rate: {items?.availability_rate_percent ?? 0}%
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">
                  Missing descriptions
                </p>
                <p className="mt-1 text-xl font-semibold">
                  {items?.items_without_description ?? 0}
                </p>
              </div>
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">
                  Missing/invalid prices
                </p>
                <p className="mt-1 text-xl font-semibold">
                  {items?.items_missing_or_invalid_price ?? 0}
                </p>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Dietary labels
              </p>
              {items?.dietary_breakdown.length ? (
                <div className="flex flex-wrap gap-2">
                  {items.dietary_breakdown.map((d) => (
                    <Badge key={d.dietary_label} variant="outline">
                      {d.dietary_label}: {d.item_count}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No items recorded yet.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Operational Activity */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">
                Recent Operational Activity
              </CardTitle>
              <CardDescription>
                Latest menu updates, AI imports, and owner approvals.
              </CardDescription>
            </div>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </div>
        </CardHeader>
        <CardContent>
          {!activity || activity.events.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No operational events recorded yet.
            </p>
          ) : (
            <div className="divide-y">
              {activity.events.slice(0, 10).map((ev) => (
                <div
                  key={ev.event_id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{ev.summary}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(ev.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
