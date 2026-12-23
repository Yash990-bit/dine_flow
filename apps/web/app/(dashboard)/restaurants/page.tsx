"use client";

import Link from "next/link";
import { Plus, Store } from "lucide-react";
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

export default function RestaurantsPage() {
  const {
    restaurants,
    activeRestaurant,
    selectRestaurant,
    isLoading,
    error,
  } = useActiveRestaurant();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Restaurants</h1>
          <p className="text-sm text-muted-foreground">
            Switch active context or onboard additional restaurant locations.
          </p>
        </div>
        <Link href="/onboarding">
          <Button size="sm">
            <Plus className="h-4 w-4" />
            New restaurant
          </Button>
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2].map((n) => (
            <div key={n} className="h-36 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : restaurants.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">No restaurants found</CardTitle>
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
              <Card key={rest.id} className={isActive ? "border-primary" : ""}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                        <Store className="h-4 w-4" />
                      </div>
                      <div>
                        <CardTitle className="text-base">{rest.name}</CardTitle>
                        <CardDescription>
                          {rest.cuisine_type ?? "General"} &middot;{" "}
                          {rest.city ?? rest.timezone}
                        </CardDescription>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {rest.role && <Badge variant="outline">{rest.role}</Badge>}
                      {isActive && <Badge>Active</Badge>}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    Created {new Date(rest.created_at).toLocaleDateString()} &middot;{" "}
                    {rest.currency}
                  </span>
                  <div className="flex items-center gap-2">
                    {!isActive && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => selectRestaurant(rest.id)}
                      >
                        Switch
                      </Button>
                    )}
                    <Link href="/settings">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => selectRestaurant(rest.id)}
                      >
                        Settings
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
