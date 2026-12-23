"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useActiveRestaurant } from "@/hooks/use-active-restaurant";
import { ApiClientError } from "@/lib/api/client";
import { updateRestaurant } from "@/lib/restaurant/api";
import {
  type RestaurantFormInput,
  restaurantSchema,
} from "@/lib/restaurant/schemas";

export default function SettingsPage() {
  const { activeRestaurant, refreshRestaurants } = useActiveRestaurant();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isOwner = activeRestaurant?.role === "OWNER";

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RestaurantFormInput>({
    resolver: zodResolver(restaurantSchema),
  });

  useEffect(() => {
    if (activeRestaurant) {
      reset({
        name: activeRestaurant.name,
        description: activeRestaurant.description ?? "",
        cuisine_type: activeRestaurant.cuisine_type ?? "",
        email: activeRestaurant.email ?? "",
        phone: activeRestaurant.phone ?? "",
        address_line1: activeRestaurant.address_line1 ?? "",
        city: activeRestaurant.city ?? "",
        state: activeRestaurant.state ?? "",
        postal_code: activeRestaurant.postal_code ?? "",
        country: activeRestaurant.country ?? "",
        currency: activeRestaurant.currency,
        timezone: activeRestaurant.timezone,
      });
    }
  }, [activeRestaurant, reset]);

  async function onSubmit(values: RestaurantFormInput) {
    if (!activeRestaurant) return;
    setMessage(null);
    setError(null);
    try {
      await updateRestaurant(activeRestaurant.id, values);
      await refreshRestaurants();
      setMessage("Restaurant settings saved.");
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to update settings.",
      );
    }
  }

  if (!activeRestaurant) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <CardTitle>Settings</CardTitle>
          <CardDescription>
            Select or create a restaurant to configure its settings.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Restaurant Settings</CardTitle>
          <CardDescription>
            {isOwner
              ? "Update profile, contact details, and currency for this restaurant."
              : "Only restaurant OWNERs can modify restaurant settings."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {message && (
              <div className="rounded-md border border-primary/30 bg-primary/10 px-3 py-2 text-sm text-primary">
                {message}
              </div>
            )}
            {error && (
              <div
                role="alert"
                className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {error}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="s_name">Name</Label>
                <Input id="s_name" disabled={!isOwner} {...register("name")} />
                {errors.name && (
                  <p className="text-xs text-destructive">{errors.name.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s_cuisine">Cuisine type</Label>
                <Input
                  id="s_cuisine"
                  disabled={!isOwner}
                  {...register("cuisine_type")}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s_currency">Currency</Label>
                <Input
                  id="s_currency"
                  disabled={!isOwner}
                  maxLength={3}
                  {...register("currency")}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s_city">City</Label>
                <Input id="s_city" disabled={!isOwner} {...register("city")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="s_tz">Timezone</Label>
                <Input
                  id="s_tz"
                  disabled={!isOwner}
                  {...register("timezone")}
                />
              </div>
            </div>

            {isOwner && (
              <div className="flex justify-end">
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Saving..." : "Save settings"}
                </Button>
              </div>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
