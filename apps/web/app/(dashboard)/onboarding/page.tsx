"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
import { createRestaurant } from "@/lib/restaurant/api";
import {
  type RestaurantFormInput,
  restaurantSchema,
} from "@/lib/restaurant/schemas";

export default function OnboardingPage() {
  const router = useRouter();
  const { refreshRestaurants, selectRestaurant } = useActiveRestaurant();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RestaurantFormInput>({
    resolver: zodResolver(restaurantSchema),
    defaultValues: {
      currency: "INR",
      timezone: "Asia/Kolkata",
    },
  });

  async function onSubmit(values: RestaurantFormInput) {
    setServerError(null);
    try {
      const created = await createRestaurant(values);
      await refreshRestaurants();
      selectRestaurant(created.id);
      router.replace("/dashboard");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
      } else {
        setServerError("Failed to create restaurant.");
      }
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Onboard a New Restaurant</CardTitle>
          <CardDescription>
            You will automatically be assigned as the OWNER of this restaurant.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {serverError && (
              <div
                role="alert"
                className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {serverError}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="name">Restaurant name *</Label>
                <Input
                  id="name"
                  placeholder="Spice Route Bistro"
                  {...register("name")}
                />
                {errors.name && (
                  <p className="text-xs text-destructive">{errors.name.message}</p>
                )}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="description">Description</Label>
                <Input
                  id="description"
                  placeholder="Modern regional Indian dining"
                  {...register("description")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cuisine_type">Cuisine type</Label>
                <Input
                  id="cuisine_type"
                  placeholder="Indian, Italian, Cafe..."
                  {...register("cuisine_type")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="currency">Currency (ISO 4217) *</Label>
                <Input
                  id="currency"
                  placeholder="INR"
                  maxLength={3}
                  {...register("currency")}
                />
                {errors.currency && (
                  <p className="text-xs text-destructive">
                    {errors.currency.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="email">Contact email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="contact@spiceroute.com"
                  {...register("email")}
                />
                {errors.email && (
                  <p className="text-xs text-destructive">{errors.email.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  placeholder="+91 98765 43210"
                  {...register("phone")}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="address_line1">Address</Label>
                <Input
                  id="address_line1"
                  placeholder="100 Feet Road, Indiranagar"
                  {...register("address_line1")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="city">City</Label>
                <Input id="city" placeholder="Bengaluru" {...register("city")} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="state">State</Label>
                <Input id="state" placeholder="Karnataka" {...register("state")} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="postal_code">Postal code</Label>
                <Input
                  id="postal_code"
                  placeholder="560038"
                  {...register("postal_code")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="country">Country</Label>
                <Input id="country" placeholder="India" {...register("country")} />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="timezone">Timezone *</Label>
                <Input
                  id="timezone"
                  placeholder="Asia/Kolkata"
                  {...register("timezone")}
                />
                {errors.timezone && (
                  <p className="text-xs text-destructive">
                    {errors.timezone.message}
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Creating restaurant..." : "Create restaurant"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
