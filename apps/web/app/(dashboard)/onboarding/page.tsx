"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Globe,
  MapPin,
  Sparkles,
  Store,
  UtensilsCrossed,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CustomSelect,
  type CustomSelectOption,
} from "@/components/ui/custom-select";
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

const CURRENCY_OPTIONS: CustomSelectOption[] = [
  { value: "INR", label: "₹ Indian Rupee", hint: "INR" },
  { value: "USD", label: "$ US Dollar", hint: "USD" },
  { value: "EUR", label: "€ Euro", hint: "EUR" },
  { value: "GBP", label: "£ British Pound", hint: "GBP" },
  { value: "AED", label: "UAE Dirham", hint: "AED" },
  { value: "SGD", label: "S$ Singapore Dollar", hint: "SGD" },
  { value: "AUD", label: "A$ Australian Dollar", hint: "AUD" },
  { value: "CAD", label: "C$ Canadian Dollar", hint: "CAD" },
  { value: "JPY", label: "¥ Japanese Yen", hint: "JPY" },
];

const TIMEZONE_OPTIONS: CustomSelectOption[] = [
  { value: "Asia/Kolkata", label: "India (IST)", hint: "UTC+5:30" },
  { value: "Asia/Dubai", label: "UAE / Dubai (GST)", hint: "UTC+4" },
  { value: "Asia/Singapore", label: "Singapore (SGT)", hint: "UTC+8" },
  { value: "Europe/London", label: "UK / London (GMT)", hint: "UTC+0" },
  { value: "Europe/Paris", label: "Central Europe (CET)", hint: "UTC+1" },
  { value: "America/New_York", label: "US Eastern (ET)", hint: "UTC-5" },
  { value: "America/Chicago", label: "US Central (CT)", hint: "UTC-6" },
  { value: "America/Los_Angeles", label: "US Pacific (PT)", hint: "UTC-8" },
  { value: "Australia/Sydney", label: "Australia / Sydney", hint: "UTC+10" },
  { value: "Asia/Tokyo", label: "Japan (JST)", hint: "UTC+9" },
];

const NEXT_STEPS = [
  {
    step: "01",
    title: "Owner workspace ready",
    detail: "Opens immediately with full Owner approval permissions.",
  },
  {
    step: "02",
    title: "AI Menu Import",
    detail: "Upload a menu photo or PDF to extract dishes and prices.",
  },
  {
    step: "03",
    title: "Human-approved diffs",
    detail: "Every AI edit stages as a draft until you approve it live.",
  },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { refreshRestaurants, selectRestaurant } = useActiveRestaurant();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RestaurantFormInput>({
    resolver: zodResolver(restaurantSchema),
    defaultValues: {
      currency: "INR",
      timezone: "Asia/Kolkata",
    },
  });

  const rawName = watch("name")?.trim() || "";
  const rawCuisine = watch("cuisine_type")?.trim() || "";
  const rawDescription = watch("description")?.trim() || "";
  const rawCurrency = (watch("currency")?.trim() || "INR").toUpperCase();
  const rawTimezone = watch("timezone")?.trim() || "Asia/Kolkata";
  const watchedCity = watch("city")?.trim();
  const watchedCountry = watch("country")?.trim();

  const watchedName = rawName || "Spice Route Bistro";
  const watchedCuisine = rawCuisine || "Modern Indian";
  const locationLabel = [watchedCity, watchedCountry]
    .filter(Boolean)
    .join(", ");

  const requiredCompleted = [
    Boolean(rawName),
    Boolean(rawCurrency),
    Boolean(rawTimezone),
  ].filter(Boolean).length;
  const readinessPct = Math.round((requiredCompleted / 3) * 100);
  const isReady = requiredCompleted === 3;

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
    <div className="mx-auto max-w-5xl space-y-6 pb-8">
      {/* Header */}
      <div
        className={`transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
        }`}
      >
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
          <Sparkles className="h-3 w-3" />
          Workspace setup
        </span>
        <h1 className="mt-2 font-serif text-3xl font-medium tracking-tight text-foreground sm:text-[34px]">
          Onboard a new restaurant
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Set up your restaurant workspace in under a minute. You will
          automatically be assigned as the{" "}
          <span className="font-medium text-foreground">Owner</span>.
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Left: Clean, Focused Form */}
        <Card
          className={`border-border/80 bg-card shadow-[0_10px_30px_rgba(31,27,22,0.04)] transition-all delay-75 duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] lg:col-span-7 ${
            mounted ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
          }`}
        >
          <CardHeader className="border-b border-border/60 pb-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base font-semibold">
                  Restaurant details
                </CardTitle>
                <CardDescription className="mt-0.5">
                  Start with the essentials—update contact or address info
                  anytime in Settings.
                </CardDescription>
              </div>
              <span
                className={`hidden shrink-0 items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition-all duration-300 sm:inline-flex ${
                  isReady
                    ? "border-primary/30 bg-primary/10 text-primary"
                    : "border-border bg-secondary/60 text-muted-foreground"
                }`}
              >
                {isReady ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                ) : (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    className="h-3.5 w-3.5 -rotate-90"
                  >
                    <circle
                      cx="10"
                      cy="10"
                      r="7"
                      fill="none"
                      stroke="currentColor"
                      strokeOpacity="0.22"
                      strokeWidth="2.5"
                    />
                    <circle
                      cx="10"
                      cy="10"
                      r="7"
                      fill="none"
                      stroke="hsl(var(--primary))"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeDasharray={43.98}
                      strokeDashoffset={43.98 * (1 - readinessPct / 100)}
                      className="transition-[stroke-dashoffset] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    />
                  </svg>
                )}
                <span>
                  {isReady ? "Ready to create" : `${requiredCompleted} of 3 required`}
                </span>
              </span>
            </div>
          </CardHeader>

          <CardContent className="pt-5">
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="space-y-5"
              noValidate
            >
              {serverError && (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
                >
                  {serverError}
                </div>
              )}

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="name">Restaurant name *</Label>
                  <Input
                    id="name"
                    placeholder="Spice Route Bistro"
                    className="transition-shadow focus-visible:shadow-[0_0_0_3px_rgba(196,98,45,0.12)]"
                    {...register("name")}
                  />
                  {errors.name && (
                    <p className="text-xs text-destructive">
                      {errors.name.message}
                    </p>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="cuisine_type">Cuisine type</Label>
                    <Input
                      id="cuisine_type"
                      placeholder="Indian, Italian, Cafe..."
                      className="transition-shadow focus-visible:shadow-[0_0_0_3px_rgba(196,98,45,0.12)]"
                      {...register("cuisine_type")}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="currency">Currency *</Label>
                    <CustomSelect
                      id="currency"
                      value={rawCurrency}
                      options={CURRENCY_OPTIONS}
                      onChange={(val) =>
                        setValue("currency", val, {
                          shouldValidate: true,
                          shouldDirty: true,
                        })
                      }
                    />
                    {errors.currency && (
                      <p className="text-xs text-destructive">
                        {errors.currency.message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="timezone">Timezone *</Label>
                    <CustomSelect
                      id="timezone"
                      value={rawTimezone}
                      options={TIMEZONE_OPTIONS}
                      onChange={(val) =>
                        setValue("timezone", val, {
                          shouldValidate: true,
                          shouldDirty: true,
                        })
                      }
                    />
                    {errors.timezone && (
                      <p className="text-xs text-destructive">
                        {errors.timezone.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="description">Short description</Label>
                    <Input
                      id="description"
                      placeholder="Modern regional Indian dining"
                      className="transition-shadow focus-visible:shadow-[0_0_0_3px_rgba(196,98,45,0.12)]"
                      {...register("description")}
                    />
                  </div>
                </div>
              </div>

              {/* Smooth Accordion for Optional Contact & Location */}
              <div className="border-t border-border/70 pt-3">
                <button
                  type="button"
                  onClick={() => setShowMoreDetails((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-300 ease-out ${
                      showMoreDetails ? "rotate-180 text-primary" : ""
                    }`}
                  />
                  {showMoreDetails
                    ? "Hide contact & street address"
                    : "Add contact email, phone & address (optional)"}
                </button>

                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    showMoreDetails
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="space-y-4 pt-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="email">Contact email</Label>
                          <Input
                            id="email"
                            type="email"
                            placeholder="contact@spiceroute.com"
                            {...register("email")}
                          />
                          {errors.email && (
                            <p className="text-xs text-destructive">
                              {errors.email.message}
                            </p>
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
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="address_line1">Street address</Label>
                        <Input
                          id="address_line1"
                          placeholder="100 Feet Road, Indiranagar"
                          {...register("address_line1")}
                        />
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="city">City</Label>
                          <Input
                            id="city"
                            placeholder="Bengaluru"
                            {...register("city")}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="state">State</Label>
                          <Input
                            id="state"
                            placeholder="Karnataka"
                            {...register("state")}
                          />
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
                          <Input
                            id="country"
                            placeholder="India"
                            {...register("country")}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-border/70 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.back()}
                >
                  Cancel
                </Button>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="group relative inline-block disabled:pointer-events-none disabled:opacity-60"
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 rounded-lg border border-foreground bg-primary opacity-0 transition-[transform,opacity] duration-200 ease-out group-hover:translate-x-1 group-hover:translate-y-1 group-hover:opacity-100 group-active:translate-x-0 group-active:translate-y-0"
                  />
                  <span className="relative inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-foreground bg-foreground px-5 text-sm font-medium text-background transition-transform duration-200 ease-out group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 group-active:translate-x-0 group-active:translate-y-0">
                    {isSubmitting ? "Creating restaurant..." : "Create restaurant"}
                    <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
                  </span>
                </button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Right: Animated Live Workspace Preview + Timeline */}
        <div
          className={`space-y-4 transition-all delay-150 duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] lg:col-span-5 ${
            mounted ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
          }`}
        >
          <Card className="relative overflow-hidden border-border/80 bg-[#FAF6EF] shadow-[0_12px_32px_rgba(31,27,22,0.06)]">
            {/* Subtle top-right watercolor accent */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full opacity-45 blur-2xl"
              style={{
                background:
                  "radial-gradient(circle, rgba(213,138,79,0.55) 0%, rgba(196,98,45,0.22) 60%, transparent 100%)",
              }}
            />

            <CardHeader className="relative z-10 pb-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Live workspace preview
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                  Owner
                </span>
              </div>

              {/* Smooth readiness bar */}
              <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-border/70">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ width: `${readinessPct}%` }}
                />
              </div>
            </CardHeader>

            <CardContent className="relative z-10 space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-card text-primary shadow-sm transition-transform duration-300 hover:scale-105">
                  <Store className="h-5 w-5" strokeWidth={1.6} />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-serif text-xl font-medium text-foreground transition-all duration-200">
                    {watchedName}
                  </p>
                  <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                    <UtensilsCrossed className="h-3 w-3 shrink-0 text-primary/70" />
                    {watchedCuisine}
                  </p>
                </div>
              </div>

              {rawDescription && (
                <p className="rounded-lg border border-border/60 bg-card/70 px-3 py-2 text-xs italic text-muted-foreground transition-opacity duration-300">
                  “{rawDescription}”
                </p>
              )}

              <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-border/70 bg-card/90 p-3 text-xs shadow-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Globe className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <span className="truncate font-mono font-medium text-foreground">
                    {rawCurrency}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <span className="truncate text-foreground">
                    {locationLabel || rawTimezone}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/80 bg-card shadow-[0_10px_28px_rgba(31,27,22,0.04)]">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">
                What happens next
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {NEXT_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="group flex items-start gap-3 rounded-lg p-1.5 transition-colors duration-200 hover:bg-secondary/50"
                >
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-primary/25 bg-primary/10 font-mono text-[10px] font-semibold text-primary transition-transform duration-200 group-hover:scale-105">
                    {item.step}
                  </div>
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                      {item.title}
                      <CheckCircle2 className="h-3 w-3 text-primary/70 opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {item.detail}
                    </p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
