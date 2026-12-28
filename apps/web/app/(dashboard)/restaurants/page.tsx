"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Globe,
  MapPin,
  Plus,
  Settings,
  Sparkles,
  Store,
  UtensilsCrossed,
} from "lucide-react";
import { AuthCardWatercolor } from "@/components/auth/auth-card-watercolor";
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
import type { Restaurant } from "@/types/restaurant";

export default function RestaurantsPage() {
  const {
    restaurants,
    activeRestaurant,
    selectRestaurant,
    refreshRestaurants,
    isLoading,
    error,
  } = useActiveRestaurant();
  const [settingsRestaurant, setSettingsRestaurant] =
    useState<Restaurant | null>(null);

  return (
    <>
      <div
        className={`mx-auto max-w-6xl space-y-6 pb-8 transition-[transform,opacity] duration-[680ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
          settingsRestaurant
            ? "scale-[0.975] opacity-80"
            : "scale-100 opacity-100"
        }`}
      >
        {/* Editorial Header */}
        <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-[#FFFEFC] p-5 shadow-[0_12px_34px_rgba(31,27,22,0.05)] sm:p-6">
          <AuthCardWatercolor />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
                <Sparkles className="h-3 w-3" />
                Multi-location workspaces
              </span>
              <h1 className="mt-2 font-serif text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
                Restaurants
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Switch active context or onboard additional restaurant
                locations.
              </p>
            </div>

            <Link href="/onboarding" className="group relative inline-block">
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-lg border border-foreground bg-primary opacity-0 transition-[transform,opacity] duration-200 ease-out group-hover:translate-x-1 group-hover:translate-y-1 group-hover:opacity-100 group-active:translate-x-0 group-active:translate-y-0"
              />
              <span className="relative inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-foreground bg-foreground px-4 text-xs font-medium text-background transition-transform duration-200 ease-out group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 group-active:translate-x-0 group-active:translate-y-0">
                <Plus className="h-3.5 w-3.5" />
                New restaurant
              </span>
            </Link>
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

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-40 animate-pulse rounded-2xl bg-muted/70"
              />
            ))}
          </div>
        ) : restaurants.length === 0 ? (
          <Card className="border-border/80 bg-card shadow-sm">
            <CardHeader>
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Store className="h-5 w-5" />
              </div>
              <CardTitle className="font-serif text-xl font-medium">
                No restaurants found
              </CardTitle>
              <CardDescription>
                Create your first restaurant to manage menus and operations.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link href="/onboarding">
                <Button size="sm">Create restaurant</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {restaurants.map((rest) => {
              const isActive = activeRestaurant?.id === rest.id;
              return (
                <Card
                  key={rest.id}
                  className={`group transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                    isActive
                      ? "border-primary/45 bg-[#FAF6EF]/80 shadow-sm"
                      : "border-border/80 bg-card shadow-sm hover:border-primary/30"
                  }`}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                            isActive
                              ? "border-primary/25 bg-primary text-primary-foreground"
                              : "border-border bg-primary/10 text-primary"
                          }`}
                        >
                          <Store className="h-5 w-5" />
                        </div>
                        <div>
                          <CardTitle className="font-serif text-xl font-medium tracking-tight">
                            {rest.name}
                          </CardTitle>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1">
                              <UtensilsCrossed className="h-3 w-3 text-primary/80" />
                              {rest.cuisine_type ?? "General"}
                            </span>
                            <span>&middot;</span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3 text-primary/80" />
                              {rest.city ?? rest.timezone}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {rest.role && (
                          <Badge
                            variant="outline"
                            className="bg-card text-[10px] font-medium"
                          >
                            {rest.role}
                          </Badge>
                        )}
                        {isActive && (
                          <Badge className="gap-1 text-[10px]">
                            <CheckCircle2 className="h-3 w-3" />
                            Active
                          </Badge>
                        )}
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                      <Globe className="h-3 w-3 text-primary/75" />
                      {rest.currency} &middot; Created{" "}
                      {new Date(rest.created_at).toLocaleDateString()}
                    </span>
                    <div className="flex items-center gap-2">
                      {!isActive && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 bg-card text-xs"
                          onClick={() => selectRestaurant(rest.id)}
                        >
                          Switch
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 gap-1.5 bg-card text-xs"
                        onClick={() => {
                          selectRestaurant(rest.id);
                          setSettingsRestaurant(rest);
                        }}
                      >
                        <Settings className="h-3.5 w-3.5" />
                        Settings
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {settingsRestaurant && (
        <RestaurantSettingsModal
          open={Boolean(settingsRestaurant)}
          onClose={() => setSettingsRestaurant(null)}
          restaurant={settingsRestaurant}
          onSaved={refreshRestaurants}
        />
      )}
    </>
  );
}
