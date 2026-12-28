"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Settings, X } from "lucide-react";
import { AuthCardWatercolor } from "@/components/auth/auth-card-watercolor";
import { Button } from "@/components/ui/button";
import {
  CustomSelect,
  type CustomSelectOption,
} from "@/components/ui/custom-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiClientError } from "@/lib/api/client";
import { updateRestaurant } from "@/lib/restaurant/api";
import {
  type RestaurantFormInput,
  restaurantSchema,
} from "@/lib/restaurant/schemas";
import type { Restaurant } from "@/types/restaurant";

const CURRENCY_OPTIONS: CustomSelectOption[] = [
  { value: "INR", label: "₹ Indian Rupee", hint: "INR" },
  { value: "USD", label: "$ US Dollar", hint: "USD" },
  { value: "EUR", label: "€ Euro", hint: "EUR" },
  { value: "GBP", label: "£ British Pound", hint: "GBP" },
  { value: "AED", label: "UAE Dirham", hint: "AED" },
  { value: "SGD", label: "S$ Singapore Dollar", hint: "SGD" },
];

const TIMEZONE_OPTIONS: CustomSelectOption[] = [
  { value: "Asia/Kolkata", label: "India (IST)", hint: "UTC+5:30" },
  { value: "Asia/Dubai", label: "UAE / Dubai (GST)", hint: "UTC+4" },
  { value: "Asia/Singapore", label: "Singapore (SGT)", hint: "UTC+8" },
  { value: "Europe/London", label: "UK / London (GMT)", hint: "UTC+0" },
  { value: "America/New_York", label: "US Eastern (ET)", hint: "UTC-5" },
  { value: "America/Los_Angeles", label: "US Pacific (PT)", hint: "UTC-8" },
];

interface RestaurantSettingsModalProps {
  open: boolean;
  onClose: () => void;
  restaurant: Restaurant;
  onSaved: () => Promise<void>;
}

export function RestaurantSettingsModal({
  open,
  onClose,
  restaurant,
  onSaved,
}: RestaurantSettingsModalProps) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isOwner = restaurant.role === "OWNER";

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RestaurantFormInput>({
    resolver: zodResolver(restaurantSchema),
  });

  useEffect(() => {
    if (open) {
      setMounted(true);
      setMessage(null);
      setError(null);
      reset({
        name: restaurant.name,
        description: restaurant.description ?? "",
        cuisine_type: restaurant.cuisine_type ?? "",
        email: restaurant.email ?? "",
        phone: restaurant.phone ?? "",
        address_line1: restaurant.address_line1 ?? "",
        city: restaurant.city ?? "",
        state: restaurant.state ?? "",
        postal_code: restaurant.postal_code ?? "",
        country: restaurant.country ?? "",
        currency: restaurant.currency,
        timezone: restaurant.timezone,
      });

      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setVisible(true));
      });
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") onClose();
      };
      window.addEventListener("keydown", onKeyDown);
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
        window.removeEventListener("keydown", onKeyDown);
      };
    } else if (mounted) {
      setVisible(false);
      const timer = setTimeout(() => setMounted(false), 480);
      return () => clearTimeout(timer);
    }
  }, [open, mounted, restaurant, reset, onClose]);

  async function onSubmit(values: RestaurantFormInput) {
    setMessage(null);
    setError(null);
    try {
      await updateRestaurant(restaurant.id, values);
      await onSaved();
      setMessage("Restaurant settings saved.");
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to update settings.",
      );
    }
  }

  if (!mounted) return null;

  const currentCurrency = (watch("currency") || restaurant.currency).toUpperCase();
  const currentTimezone = watch("timezone") || restaurant.timezone;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Restaurant Settings"
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 transition-[opacity,background-color,backdrop-filter] duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible
          ? "bg-foreground/25 backdrop-blur-[6px] opacity-100"
          : "bg-foreground/0 backdrop-blur-0 opacity-0"
      }`}
      onClick={onClose}
    >
      <div
        className={`relative w-full max-w-lg rounded-2xl border border-border bg-[#FFFEFC] p-6 shadow-[0_28px_70px_rgba(31,27,22,0.22)] transition-[transform,opacity] duration-[580ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform sm:p-7 ${
          visible
            ? "translate-y-0 scale-100 opacity-100"
            : "translate-y-6 scale-[0.96] opacity-0"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <AuthCardWatercolor />
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close settings"
          className="absolute right-4 top-4 z-10 inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary/80 hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative z-10">
          <div className="mb-5 pr-8">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
              <Settings className="h-3 w-3" />
              Workspace settings
            </span>
            <h2 className="mt-2 font-serif text-2xl font-medium tracking-tight text-foreground">
              Restaurant Settings
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {isOwner
                ? "Update profile, currency, and timezone for this restaurant."
                : "Only restaurant owners can modify restaurant settings."}
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {message && (
              <div className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-medium text-primary">
                {message}
              </div>
            )}
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {error}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="s_name">Restaurant name</Label>
                <Input
                  id="s_name"
                  disabled={!isOwner}
                  className="bg-background/85"
                  {...register("name")}
                />
                {errors.name && (
                  <p className="text-xs text-destructive">
                    {errors.name.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="s_cuisine">Cuisine type</Label>
                <Input
                  id="s_cuisine"
                  disabled={!isOwner}
                  className="bg-background/85"
                  {...register("cuisine_type")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="s_city">City</Label>
                <Input
                  id="s_city"
                  disabled={!isOwner}
                  className="bg-background/85"
                  {...register("city")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="s_currency">Currency</Label>
                {isOwner ? (
                  <CustomSelect
                    id="s_currency"
                    value={currentCurrency}
                    options={CURRENCY_OPTIONS}
                    onChange={(val) =>
                      setValue("currency", val, {
                        shouldValidate: true,
                        shouldDirty: true,
                      })
                    }
                  />
                ) : (
                  <Input
                    id="s_currency"
                    disabled
                    value={currentCurrency}
                    className="bg-background/85"
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="s_tz">Timezone</Label>
                {isOwner ? (
                  <CustomSelect
                    id="s_tz"
                    value={currentTimezone}
                    options={TIMEZONE_OPTIONS}
                    onChange={(val) =>
                      setValue("timezone", val, {
                        shouldValidate: true,
                        shouldDirty: true,
                      })
                    }
                  />
                ) : (
                  <Input
                    id="s_tz"
                    disabled
                    value={currentTimezone}
                    className="bg-background/85"
                  />
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-border/70 pt-4">
              <Button type="button" variant="outline" onClick={onClose}>
                Close
              </Button>
              {isOwner && (
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Saving..." : "Save settings"}
                </Button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
