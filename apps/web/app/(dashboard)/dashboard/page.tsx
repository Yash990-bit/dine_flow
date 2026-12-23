"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Store, UtensilsCrossed, BarChart3 } from "lucide-react";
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

export default function DashboardPage() {
  const { activeRestaurant, isLoading: restLoading } = useActiveRestaurant();
  const [overview, setOverview] = useState<RestaurantOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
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
          <CardTitle>Create your first restaurant</CardTitle>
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

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {activeRestaurant.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            {activeRestaurant.cuisine_type ?? "Restaurant"} &middot;{" "}
            {activeRestaurant.city ?? activeRestaurant.timezone} &middot;{" "}
            Currency: {activeRestaurant.currency}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/analytics">
            <Button variant="outline" size="sm">
              <BarChart3 className="h-4 w-4" />
              Analytics
            </Button>
          </Link>
          <Link href="/menus">
            <Button variant="outline" size="sm">
              <UtensilsCrossed className="h-4 w-4" />
              Manage menus
            </Button>
          </Link>
          <Link href="/onboarding">
            <Button size="sm">
              <Plus className="h-4 w-4" />
              New restaurant
            </Button>
          </Link>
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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Menus</CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {loading ? "..." : (overview?.total_menus ?? 0)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Categories</CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {loading ? "..." : (overview?.total_categories ?? 0)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Menu Items</CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {loading ? "..." : (overview?.total_items ?? 0)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Available Items</CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {loading ? "..." : (overview?.available_items ?? 0)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Menu Activity</CardTitle>
          <CardDescription>
            Latest updated items persisted in PostgreSQL
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!overview || overview.recent_items.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No menu items yet. Open{" "}
              <Link href="/menus" className="font-medium text-primary hover:underline">
                Menus
              </Link>{" "}
              to create your first menu and add items.
            </p>
          ) : (
            <div className="divide-y">
              {overview.recent_items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between py-3 text-sm"
                >
                  <div>
                    <Link
                      href={`/menus/${item.menu_id}`}
                      className="font-medium hover:underline"
                    >
                      {item.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      Updated {new Date(item.updated_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-medium tabular-nums">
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
    </div>
  );
}
