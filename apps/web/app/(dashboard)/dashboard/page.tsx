"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  CheckCircle2,
  Globe,
  Layers,
  MapPin,
  Plus,
  ScanLine,
  Settings,
  ShieldCheck,
  Sparkles,
  Store,
  UtensilsCrossed,
} from "lucide-react";
import { AuthCardWatercolor } from "@/components/auth/auth-card-watercolor";
import { ManageMenusModal } from "@/components/menu/manage-menus-modal";
import { RestaurantSettingsModal } from "@/components/restaurant/restaurant-settings-modal";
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
import { getRestaurantOverview } from "@/lib/restaurant/api";
import { formatPrice } from "@/lib/utils/format-currency";
import type { RestaurantOverview } from "@/types/restaurant";

function useCountUp(target: number, active: boolean, duration = 650) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!active) {
      setValue(0);
      return;
    }
    if (target === 0) {
      setValue(0);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, active, duration]);

  return value;
}

function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  loading,
  delayMs,
  mounted,
}: {
  label: string;
  value: number;
  hint: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  loading: boolean;
  delayMs: number;
  mounted: boolean;
}) {
  const animatedValue = useCountUp(value, mounted && !loading);

  return (
    <Card
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`group relative overflow-hidden border-border/80 bg-card shadow-sm transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:border-primary/35 hover:shadow-[0_14px_30px_rgba(31,27,22,0.08)] ${
        mounted ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
      }`}
    >
      <CardHeader className="pb-3.5">
        <div className="flex items-center justify-between">
          <CardDescription className="text-xs font-medium">
            {label}
          </CardDescription>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground">
            <Icon className="h-4 w-4" strokeWidth={1.7} />
          </div>
        </div>
        <CardTitle className="pt-1 font-serif text-3xl font-medium tabular-nums">
          {loading ? (
            <span className="inline-block h-8 w-14 animate-pulse rounded-md bg-muted" />
          ) : (
            animatedValue
          )}
        </CardTitle>
        <p className="text-[11px] text-muted-foreground">{hint}</p>
      </CardHeader>
      <div className="h-0.5 w-full bg-border/40">
        <div
          className={`h-full bg-primary/70 transition-all duration-700 ease-out group-hover:w-full ${
            mounted ? "w-1/3" : "w-0"
          }`}
        />
      </div>
    </Card>
  );
}

const PIPELINE_STEPS = [
  {
    step: "01",
    title: "Upload menu photo or PDF",
    detail: "Drop a multi-page PDF or photo in AI Import to start.",
    href: "/menus/import",
    cta: "Open AI Import",
    icon: ScanLine,
  },
  {
    step: "02",
    title: "Organize dishes & categories",
    detail: "Create menus, edit INR prices, and mark availability.",
    href: "/menus",
    cta: "Manage Menus",
    icon: UtensilsCrossed,
  },
  {
    step: "03",
    title: "Review & approve live diffs",
    detail: "Every AI update waits for your Owner sign-off before going live.",
    href: "/approvals",
    cta: "View Approvals",
    icon: ShieldCheck,
  },
];

export default function DashboardPage() {
  const { activeRestaurant, isLoading: restLoading, refreshRestaurants } =
    useActiveRestaurant();
  const [overview, setOverview] = useState<RestaurantOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [activePipelineStep, setActivePipelineStep] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [menusOpen, setMenusOpen] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setActivePipelineStep((prev) => (prev + 1) % PIPELINE_STEPS.length);
    }, 3200);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!activeRestaurant) {
      setOverview(null);
      return;
    }
    const controller = new AbortController();
    async function load() {
      try {
        setLoading(true);
        setError(null);
        const data = await getRestaurantOverview(
          activeRestaurant!.id,
          controller.signal,
        );
        setOverview(data);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error ? err.message : "Failed to load overview.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [activeRestaurant]);

  if (restLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="h-32 animate-pulse rounded-2xl bg-muted/70" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-xl bg-muted/70" />
          ))}
        </div>
        <div className="h-56 animate-pulse rounded-xl bg-muted/70" />
      </div>
    );
  }

  if (!activeRestaurant) {
    return (
      <Card className="mx-auto max-w-xl border-border/80 bg-card shadow-sm">
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Store className="h-5 w-5" />
          </div>
          <CardTitle className="font-serif text-2xl font-medium">
            Create your first restaurant
          </CardTitle>
          <CardDescription>
            Set up a restaurant profile to start organizing menus, categories,
            food items, and pricing.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/onboarding">
            <Button>
              <Plus className="h-4 w-4" />
              Onboard restaurant
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const kpis = [
    {
      label: "Total Menus",
      value: overview?.total_menus ?? 0,
      icon: BookOpen,
      hint: "Active & draft catalogs",
    },
    {
      label: "Total Categories",
      value: overview?.total_categories ?? 0,
      icon: Layers,
      hint: "Starters, mains, drinks",
    },
    {
      label: "Total Menu Items",
      value: overview?.total_items ?? 0,
      icon: UtensilsCrossed,
      hint: "Synced dishes",
    },
    {
      label: "Available Items",
      value: overview?.available_items ?? 0,
      icon: CheckCircle2,
      hint: "Currently orderable",
    },
  ];

  return (
    <>
      <div
        className={`mx-auto max-w-6xl space-y-6 pb-8 transition-[transform,opacity] duration-[680ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
          settingsOpen || menusOpen
            ? "scale-[0.975] opacity-80"
            : "scale-100 opacity-100"
        }`}
      >
      {/* Restaurant Hero Header with subtle watercolor wash */}
      <div
        className={`relative overflow-hidden rounded-2xl border border-border/80 bg-[#FFFEFC] p-6 shadow-[0_14px_38px_rgba(31,27,22,0.06)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
        }`}
      >
        <AuthCardWatercolor />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                Active workspace
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-border/80 bg-card/85 px-2.5 py-0.5 text-[11px] text-muted-foreground">
                <Sparkles className="h-3 w-3 text-primary" />
                Owner-approved writes
              </span>
            </div>

            <h1 className="font-serif text-3xl font-medium tracking-tight text-foreground sm:text-[36px]">
              {activeRestaurant.name}
            </h1>

            <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card/90 px-2.5 py-1 shadow-xs">
                <UtensilsCrossed className="h-3 w-3 text-primary" />
                {activeRestaurant.cuisine_type ?? "Restaurant"}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card/90 px-2.5 py-1 shadow-xs">
                <MapPin className="h-3 w-3 text-primary" />
                {activeRestaurant.city ?? activeRestaurant.timezone}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-card/90 px-2.5 py-1 font-mono shadow-xs">
                <Globe className="h-3 w-3 text-primary" />
                {activeRestaurant.currency}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="bg-card/95"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings className="h-4 w-4" />
              Settings
            </Button>
            <Link href="/analytics">
              <Button variant="outline" size="sm" className="bg-card/95">
                <BarChart3 className="h-4 w-4" />
                Analytics
              </Button>
            </Link>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="bg-card/95"
              onClick={() => setMenusOpen(true)}
            >
              <UtensilsCrossed className="h-4 w-4" />
              Manage menus
            </Button>
            <Link href="/onboarding" className="group relative inline-block">
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-lg border border-foreground bg-primary opacity-0 transition-[transform,opacity] duration-200 ease-out group-hover:translate-x-1 group-hover:translate-y-1 group-hover:opacity-100 group-active:translate-x-0 group-active:translate-y-0"
              />
              <span className="relative inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-foreground bg-foreground px-3.5 text-xs font-medium text-background transition-transform duration-200 ease-out group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 group-active:translate-x-0 group-active:translate-y-0">
                <Plus className="h-3.5 w-3.5" />
                New restaurant
              </span>
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {/* Animated KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi, idx) => (
          <KpiCard
            key={kpi.label}
            label={kpi.label}
            value={kpi.value}
            hint={kpi.hint}
            icon={kpi.icon}
            loading={loading}
            delayMs={60 + idx * 55}
            mounted={mounted}
          />
        ))}
      </div>

      {/* Main 2-Column Workspace Studio */}
      <div
        className={`grid items-start gap-6 transition-all delay-200 duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] lg:grid-cols-12 ${
          mounted ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
        }`}
      >
        {/* Left: Recent Menu Activity or Interactive Launch Workflow */}
        <Card className="border-border/80 bg-card shadow-sm lg:col-span-7">
          <CardHeader className="border-b border-border/60 pb-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  {overview && overview.recent_items.length > 0
                    ? "Recent Menu Activity"
                    : "Launch your first live menu"}
                </CardTitle>
                <CardDescription>
                  {overview && overview.recent_items.length > 0
                    ? "Latest updated dishes across your restaurant menus"
                    : "Follow these 3 steps to digitize and publish your dishes"}
                </CardDescription>
              </div>
              {overview && overview.recent_items.length > 0 && (
                <Link
                  href="/menus"
                  className="text-xs font-medium text-primary hover:underline"
                >
                  View all menus
                </Link>
              )}
            </div>
          </CardHeader>

          <CardContent className="pt-5">
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-14 animate-pulse rounded-xl bg-muted/60"
                  />
                ))}
              </div>
            ) : !overview || overview.recent_items.length === 0 ? (
              <div className="space-y-3">
                {PIPELINE_STEPS.map((item, idx) => {
                  const Icon = item.icon;
                  const isActive = idx === activePipelineStep;
                  return (
                    <Link
                      key={item.step}
                      href={item.href}
                      onMouseEnter={() => setActivePipelineStep(idx)}
                      className={`group flex items-center justify-between gap-4 rounded-xl border p-3.5 transition-all duration-300 ${
                        isActive
                          ? "border-primary/40 bg-[#FAF6EF] shadow-sm"
                          : "border-border/70 bg-background/60 hover:border-primary/30 hover:bg-[#FAF6EF]/60"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-all duration-300 ${
                            isActive
                              ? "border-primary/30 bg-primary text-primary-foreground scale-105"
                              : "border-border bg-card text-muted-foreground group-hover:text-primary"
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] font-semibold text-primary">
                              {item.step}
                            </span>
                            <p className="text-sm font-medium text-foreground">
                              {item.title}
                            </p>
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {item.detail}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 text-xs font-medium transition-all duration-200 ${
                          isActive
                            ? "text-primary translate-x-0"
                            : "text-muted-foreground group-hover:text-primary"
                        }`}
                      >
                        <span className="hidden sm:inline">{item.cta}</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="divide-y divide-border/70">
                {overview.recent_items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-lg px-2 py-3 text-sm transition-colors hover:bg-secondary/40"
                  >
                    <div>
                      <Link
                        href={`/menus/${item.menu_id}`}
                        className="font-medium text-foreground hover:text-primary hover:underline"
                      >
                        {item.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        Updated {new Date(item.updated_at).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs font-medium tabular-nums text-foreground">
                        {formatPrice(item.price, item.currency)}
                      </span>
                      <Badge variant={item.is_available ? "default" : "outline"}>
                        {item.is_available ? "Available" : "Unavailable"}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right: Quick Operations & AI Shortcuts */}
        <div className="space-y-4 lg:col-span-5">
          <Card className="border-border/80 bg-card shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">
                Quick operations
              </CardTitle>
              <CardDescription className="text-xs">
                Jump directly into AI extraction, menu editing, or analytics
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              <Link
                href="/menus/import"
                className="group flex items-center justify-between rounded-xl border border-border/75 bg-background/70 p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:bg-[#FAF6EF]/70 hover:shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <ScanLine className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-foreground">
                      AI Menu Import
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Extract dishes from photo or PDF
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary" />
              </Link>

              <Link
                href="/assistant"
                className="group flex items-center justify-between rounded-xl border border-border/75 bg-background/70 p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:bg-[#FAF6EF]/70 hover:shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-foreground">
                      AI Operations Assistant
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Audit prices &amp; stage bulk updates
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary" />
              </Link>

              <Link
                href="/approvals"
                className="group flex items-center justify-between rounded-xl border border-border/75 bg-background/70 p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:bg-[#FAF6EF]/70 hover:shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-foreground">
                      Approval Queue
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Inspect diffs before live writes
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary" />
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
      </div>

      <RestaurantSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        restaurant={activeRestaurant}
        onSaved={refreshRestaurants}
      />

      <ManageMenusModal
        open={menusOpen}
        onClose={() => setMenusOpen(false)}
        restaurantId={activeRestaurant.id}
        restaurantName={activeRestaurant.name}
        currency={activeRestaurant.currency}
        onChanged={refreshRestaurants}
      />
    </>
  );
}
