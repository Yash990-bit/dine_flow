"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Filter,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { AuthCardWatercolor } from "@/components/auth/auth-card-watercolor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  CustomSelect,
  type CustomSelectOption,
} from "@/components/ui/custom-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useActiveRestaurant } from "@/hooks/use-active-restaurant";
import { ApiClientError } from "@/lib/api/client";
import {
  commitExtractionToDraftMenu,
  getExtractionJob,
  retryExtractionJob,
  updateExtractionReview,
} from "@/lib/extraction/api";
import type {
  ExtractedMenuDocument,
  ExtractionJob,
} from "@/types/extraction";
import type { DietaryLabel } from "@/types/restaurant";

const ACTIVE_POLL_STATUSES = new Set(["UPLOADED", "QUEUED", "PROCESSING"]);

const CURRENCY_OPTIONS: CustomSelectOption[] = [
  { value: "INR", label: "₹ Indian Rupee", hint: "INR" },
  { value: "USD", label: "$ US Dollar", hint: "USD" },
  { value: "EUR", label: "€ Euro", hint: "EUR" },
  { value: "GBP", label: "£ British Pound", hint: "GBP" },
  { value: "AED", label: "UAE Dirham", hint: "AED" },
  { value: "SGD", label: "S$ Singapore Dollar", hint: "SGD" },
];

const DIETARY_OPTIONS: {
  value: DietaryLabel;
  label: string;
  dot: string;
  pill: string;
}[] = [
  {
    value: "unknown",
    label: "Unknown",
    dot: "bg-muted-foreground/60",
    pill: "border-border bg-background text-muted-foreground",
  },
  {
    value: "vegetarian",
    label: "Veg",
    dot: "bg-emerald-600",
    pill: "border-emerald-600/30 bg-emerald-500/10 text-emerald-800",
  },
  {
    value: "non_vegetarian",
    label: "Non-Veg",
    dot: "bg-rose-600",
    pill: "border-rose-600/30 bg-rose-500/10 text-rose-800",
  },
  {
    value: "vegan",
    label: "Vegan",
    dot: "bg-teal-600",
    pill: "border-teal-600/30 bg-teal-500/10 text-teal-800",
  },
  {
    value: "gluten_free",
    label: "GF",
    dot: "bg-amber-600",
    pill: "border-amber-600/30 bg-amber-500/10 text-amber-800",
  },
];

function DietarySelect({
  value,
  onChange,
}: {
  value: DietaryLabel;
  onChange: (next: DietaryLabel) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current =
    DIETARY_OPTIONS.find((opt) => opt.value === value) ?? DIETARY_OPTIONS[0]!;

  useEffect(() => {
    if (!open) return;
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        aria-label="Dietary label"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex h-7 w-28 items-center justify-between gap-1.5 rounded-lg border px-2 text-xs font-medium transition-all duration-150 ${
          current.pill
        } ${open ? "ring-2 ring-primary/25" : "hover:border-foreground/30"}`}
      >
        <span className="flex items-center gap-1.5 truncate">
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${current.dot}`} />
          <span className="truncate">{current.label}</span>
        </span>
        <ChevronDown
          className={`h-3 w-3 shrink-0 opacity-70 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      <div
        role="listbox"
        className={`absolute left-0 top-[calc(100%+4px)] z-50 w-36 origin-top rounded-xl border border-border/90 bg-[#FFFEFC] p-1 shadow-[0_14px_34px_rgba(31,27,22,0.14)] transition-all duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open
            ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
            : "pointer-events-none -translate-y-1 scale-95 opacity-0"
        }`}
      >
        {DIETARY_OPTIONS.map((opt) => {
          const isSelected = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              role="option"
              aria-selected={isSelected}
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors ${
                isSelected
                  ? "bg-primary/10 font-medium text-foreground"
                  : "text-foreground/85 hover:bg-secondary/75"
              }`}
            >
              <span className="flex items-center gap-2">
                <span className={`h-1.5 w-1.5 rounded-full ${opt.dot}`} />
                <span>{opt.label}</span>
              </span>
              {isSelected && <Check className="h-3 w-3 text-primary" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function formatStatusLabel(status: string): string {
  switch (status) {
    case "NEEDS_REVIEW":
      return "Ready for review";
    case "COMPLETED":
      return "Draft created";
    case "PROCESSING":
      return "Extracting dishes";
    case "QUEUED":
      return "Queued";
    case "FAILED":
      return "Failed";
    default:
      return status;
  }
}

export default function ExtractionReviewPage() {
  const params = useParams<{ jobId: string }>();
  const router = useRouter();
  const jobId = params.jobId;
  const { activeRestaurant } = useActiveRestaurant();

  const [job, setJob] = useState<ExtractionJob | null>(null);
  const [draft, setDraft] = useState<ExtractedMenuDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const [activeCatIdx, setActiveCatIdx] = useState<number | "all">(0);
  const [pageByCat, setPageByCat] = useState<Record<number, number>>({});
  const [showAllByCat, setShowAllByCat] = useState<Record<number, boolean>>({});
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  const loadJob = useCallback(async () => {
    if (!activeRestaurant) return;
    const data = await getExtractionJob(activeRestaurant.id, jobId);
    setJob(data);
    if (data.result?.validated_draft) {
      setDraft((prev) => prev ?? data.result!.validated_draft);
    }
  }, [activeRestaurant, jobId]);

  useEffect(() => {
    if (!activeRestaurant) return;
    async function init() {
      try {
        setLoading(true);
        await loadJob();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load extraction job.",
        );
      } finally {
        setLoading(false);
      }
    }
    void init();
  }, [activeRestaurant, loadJob]);

  // Poll while background worker is running
  useEffect(() => {
    if (!job || !ACTIVE_POLL_STATUSES.has(job.status)) return;
    const timer = setInterval(() => {
      void loadJob();
    }, 2500);
    return () => clearInterval(timer);
  }, [job, loadJob]);

  async function handleSaveReview() {
    if (!activeRestaurant || !draft) return;
    setError(null);
    setActionMsg(null);
    try {
      setIsSaving(true);
      const updated = await updateExtractionReview(
        activeRestaurant.id,
        jobId,
        draft,
      );
      setJob(updated);
      if (updated.result) setDraft(updated.result.validated_draft);
      setActionMsg("Review changes saved.");
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to save review.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCommit() {
    if (!activeRestaurant || !draft) return;
    setError(null);
    try {
      setIsCommitting(true);
      // Save latest edits first, then commit atomically to DRAFT menu
      await updateExtractionReview(activeRestaurant.id, jobId, draft);
      const res = await commitExtractionToDraftMenu(
        activeRestaurant.id,
        jobId,
        draft.menu_name ?? undefined,
      );
      router.push(`/menus/${res.menu_id}`);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to create draft menu.",
      );
    } finally {
      setIsCommitting(false);
    }
  }

  async function handleRetry() {
    if (!activeRestaurant) return;
    setError(null);
    const updated = await retryExtractionJob(activeRestaurant.id, jobId);
    setJob(updated);
  }

  function updateItemField(
    catIdx: number,
    itemIdx: number,
    patch: Record<string, unknown>,
  ) {
    if (!draft) return;
    const nextCategories = draft.categories.map((cat, ci) => {
      if (ci !== catIdx) return cat;
      return {
        ...cat,
        items: cat.items.map((item, ii) =>
          ii === itemIdx
            ? {
                ...item,
                ...patch,
                review_flags:
                  patch.price !== undefined && patch.price !== null
                    ? item.review_flags.filter((f) => f !== "PRICE_UNREADABLE")
                    : item.review_flags,
              }
            : item,
        ),
      };
    });
    setDraft({ ...draft, categories: nextCategories });
  }

  function removeItem(catIdx: number, itemIdx: number) {
    if (!draft) return;
    const nextCategories = draft.categories.map((cat, ci) =>
      ci === catIdx
        ? { ...cat, items: cat.items.filter((_, ii) => ii !== itemIdx) }
        : cat,
    );
    setDraft({ ...draft, categories: nextCategories });
  }

  function setCategoryDietary(catIdx: number, dietary: DietaryLabel) {
    if (!draft) return;
    const nextCategories = draft.categories.map((cat, ci) =>
      ci === catIdx
        ? {
            ...cat,
            items: cat.items.map((item) => ({ ...item, dietary_label: dietary })),
          }
        : cat,
    );
    setDraft({ ...draft, categories: nextCategories });
  }

  function addBlankItem(catIdx: number) {
    if (!draft) return;
    const nextCategories = draft.categories.map((cat, ci) =>
      ci === catIdx
        ? {
            ...cat,
            items: [
              ...cat.items,
              {
                name: "New Item",
                description: null,
                price: "0.00",
                currency: draft.currency,
                dietary_label: "unknown" as DietaryLabel,
                variants: [],
                page_number: cat.page_number,
                needs_review: true,
                review_flags: ["MANUALLY_ADDED"],
              },
            ],
          }
        : cat,
    );
    setDraft({ ...draft, categories: nextCategories });
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4">
        <div className="h-8 w-64 animate-pulse rounded bg-muted" />
        <div className="h-72 animate-pulse rounded-lg bg-muted" />
      </div>
    );
  }

  if (!activeRestaurant || !job) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <CardTitle>Extraction job unavailable</CardTitle>
          <CardDescription>{error ?? "Job not found."}</CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/menu-extractions">
            <Button variant="outline">Back to extractions</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const totalItems = draft
    ? draft.categories.reduce((sum, c) => sum + c.items.length, 0)
    : 0;
  const flaggedCount = draft
    ? draft.categories.reduce(
        (sum, c) =>
          sum +
          c.items.filter(
            (item) =>
              item.price === null ||
              item.price === "" ||
              item.needs_review ||
              item.review_flags.length > 0,
          ).length,
        0,
      )
    : 0;

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      {/* Editorial Header Banner */}
      <div
        className={`relative overflow-hidden rounded-2xl border border-border/80 bg-[#FFFEFC] p-5 shadow-[0_12px_34px_rgba(31,27,22,0.05)] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:p-6 ${
          mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
        }`}
      >
        <AuthCardWatercolor />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <Link
              href="/menu-extractions"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All extractions
            </Link>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-serif text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
                Extraction Review
              </h1>
              <Badge
                variant={job.status === "COMPLETED" ? "default" : "outline"}
                className="border-primary/30 bg-primary/10 text-primary"
              >
                <Sparkles className="mr-1 h-3 w-3" />
                {formatStatusLabel(job.status)}
              </Badge>
              <span className="rounded-full border border-border/80 bg-card/90 px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                {job.completed_batches}/{job.batch_count} batches
              </span>
            </div>
          </div>

          {draft && job.status !== "COMPLETED" && (
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                variant="outline"
                size="sm"
                className="bg-card/95"
                onClick={() => void handleSaveReview()}
                disabled={isSaving}
              >
                <Save className="h-4 w-4" />
                {isSaving ? "Saving..." : "Save Review"}
              </Button>
              <button
                type="button"
                onClick={() => void handleCommit()}
                disabled={isCommitting}
                className="group relative inline-block disabled:pointer-events-none disabled:opacity-60"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-lg border border-foreground bg-primary opacity-0 transition-[transform,opacity] duration-200 ease-out group-hover:translate-x-1 group-hover:translate-y-1 group-hover:opacity-100 group-active:translate-x-0 group-active:translate-y-0"
                />
                <span className="relative inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-foreground bg-foreground px-4 text-xs font-medium text-background transition-transform duration-200 ease-out group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 group-active:translate-x-0 group-active:translate-y-0">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isCommitting ? "Creating Draft..." : "Create Draft Menu"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </button>
            </div>
          )}

          {job.approved_menu_id && (
            <Link href={`/menus/${job.approved_menu_id}`}>
              <Button size="sm">Open Created Draft Menu</Button>
            </Link>
          )}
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

      {actionMsg && (
        <div className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-2.5 text-sm text-primary">
          {actionMsg}
        </div>
      )}

      {ACTIVE_POLL_STATUSES.has(job.status) && (
        <Card className="border-primary/25 bg-[#FAF6EF] shadow-sm">
          <CardHeader className="flex flex-row items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
            <div>
              <CardTitle className="text-base">
                Processing menu with Vision AI...
              </CardTitle>
              <CardDescription>
                Status: {formatStatusLabel(job.status)} &middot; {job.page_count}{" "}
                page(s) in {job.batch_count} batch(es). Checking automatically...
              </CardDescription>
            </div>
          </CardHeader>
        </Card>
      )}

      {job.status === "FAILED" && (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle className="text-base text-destructive">
              Extraction failed
            </CardTitle>
            <CardDescription>
              {job.error_message || "An error occurred during AI extraction."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" size="sm" onClick={() => void handleRetry()}>
              <RefreshCw className="h-4 w-4" />
              Retry extraction
            </Button>
          </CardContent>
        </Card>
      )}

      {draft && (
        <div className="space-y-5">
          {/* Full-Width Menu Metadata + Category Tabs + Search Filter */}
          <Card className="border-border/80 bg-card shadow-sm">
            <CardHeader className="border-b border-border/60 pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-sm font-semibold">
                    Menu details &amp; filters
                  </CardTitle>
                  <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-muted-foreground">
                    <span className="rounded-md bg-secondary/80 px-2 py-0.5">
                      {draft.categories.length} categories
                    </span>
                    <span className="rounded-md bg-secondary/80 px-2 py-0.5">
                      {totalItems} items
                    </span>
                    {flaggedCount > 0 && (
                      <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-amber-800">
                        {flaggedCount} flagged
                      </span>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 pt-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label
                      htmlFor="rev_menu_name"
                      className="text-xs text-muted-foreground"
                    >
                      Menu name
                    </Label>
                    <Input
                      id="rev_menu_name"
                      value={draft.menu_name ?? ""}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          menu_name: e.target.value || null,
                        })
                      }
                      placeholder="Dinner Menu"
                      className="h-9"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="rev_currency"
                      className="text-xs text-muted-foreground"
                    >
                      Currency
                    </Label>
                    <CustomSelect
                      id="rev_currency"
                      value={draft.currency ?? activeRestaurant.currency}
                      options={CURRENCY_OPTIONS}
                      onChange={(val) =>
                        setDraft({ ...draft, currency: val || null })
                      }
                    />
                  </div>
                </div>

                {/* Category Tabs + Search Filter */}
                <div className="space-y-2.5 border-t border-border/60 pt-3.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveCatIdx("all")}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
                        activeCatIdx === "all"
                          ? "border-foreground bg-foreground text-background shadow-xs"
                          : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                      }`}
                    >
                      All ({totalItems})
                    </button>
                    {draft.categories.map((cat, idx) => (
                      <button
                        key={`${cat.name}-${idx}`}
                        type="button"
                        onClick={() => setActiveCatIdx(idx)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
                          activeCatIdx === idx
                            ? "border-foreground bg-foreground text-background shadow-xs"
                            : "border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                        }`}
                      >
                        {cat.name}{" "}
                        <span className="ml-1 font-mono text-[10px] opacity-75">
                          {cat.items.length}
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative min-w-[200px] flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filter extracted dishes..."
                        className="h-9 bg-background pl-8 text-xs"
                      />
                    </div>
                    {flaggedCount > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        variant={onlyFlagged ? "default" : "outline"}
                        className="h-9 text-xs"
                        onClick={() => setOnlyFlagged((prev) => !prev)}
                      >
                        <Filter className="h-3.5 w-3.5" />
                        Needs review ({flaggedCount})
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

          {draft.warnings.length > 0 && (
            <Card className="border-amber-600/30 bg-amber-500/5">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-medium">
                  <AlertTriangle
                    className="h-4 w-4 text-amber-700"
                    strokeWidth={1.5}
                  />
                  Extraction warnings ({draft.warnings.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-xs text-muted-foreground">
                {draft.warnings.map((w, i) => (
                  <p key={i}>
                    <span className="font-mono font-medium text-foreground">
                      {w.code}:
                    </span>{" "}
                    {w.message}
                  </p>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Full-Width Compact Paginated Dish Table */}
          <div className="space-y-5">
            {draft.categories
              .map((cat, catIdx) => ({ cat, catIdx }))
              .filter(
                ({ catIdx }) =>
                  activeCatIdx === "all" || activeCatIdx === catIdx,
              )
              .map(({ cat, catIdx }) => {
                const q = searchQuery.trim().toLowerCase();
                const visibleItems = cat.items
                  .map((item, itemIdx) => ({ item, itemIdx }))
                  .filter(({ item }) => {
                    if (
                      onlyFlagged &&
                      item.price !== null &&
                      item.price !== "" &&
                      !item.needs_review &&
                      item.review_flags.length === 0
                    ) {
                      return false;
                    }
                    if (q && !item.name.toLowerCase().includes(q)) {
                      return false;
                    }
                    return true;
                  });

                const PAGE_SIZE = 10;
                const showAll = Boolean(showAllByCat[catIdx]);
                const totalPages = Math.max(
                  1,
                  Math.ceil(visibleItems.length / PAGE_SIZE),
                );
                const currentPage = Math.min(
                  pageByCat[catIdx] ?? 1,
                  totalPages,
                );
                const startIdx = showAll ? 0 : (currentPage - 1) * PAGE_SIZE;
                const pagedItems = showAll
                  ? visibleItems
                  : visibleItems.slice(startIdx, startIdx + PAGE_SIZE);

                return (
                  <Card
                    key={`${cat.name}-${catIdx}`}
                    className="overflow-visible border-border/80 bg-card shadow-sm"
                  >
                    <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b bg-[#FAF6EF]/80 px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <CardTitle className="font-serif text-lg font-medium tracking-tight">
                          {cat.name}
                        </CardTitle>
                        <span className="rounded-md bg-card px-2 py-0.5 font-mono text-[11px] tabular-nums text-muted-foreground shadow-2xs">
                          {visibleItems.length}
                          {visibleItems.length !== cat.items.length
                            ? `/${cat.items.length}`
                            : ""}{" "}
                          items · p.{cat.page_number}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7.5 bg-card px-2.5 text-xs"
                          onClick={() =>
                            setCategoryDietary(catIdx, "vegetarian")
                          }
                        >
                          All Veg
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7.5 bg-card px-2.5 text-xs"
                          onClick={() => addBlankItem(catIdx)}
                        >
                          <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                          Add item
                        </Button>
                      </div>
                    </CardHeader>

                    <CardContent className="p-0">
                      {visibleItems.length === 0 ? (
                        <p className="px-5 py-6 text-xs text-muted-foreground">
                          No matching dishes in this category.
                        </p>
                      ) : (
                        <>
                          <div className="overflow-visible">
                            <table className="w-full text-left text-sm">
                              <thead>
                                <tr className="border-b border-border/60 bg-secondary/25 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                                  <th className="w-12 px-4 py-2 font-mono">#</th>
                                  <th className="px-2 py-2">Dish name</th>
                                  <th className="w-36 px-2 py-2">Dietary</th>
                                  <th className="w-36 px-2 py-2 text-right">
                                    Price ({draft.currency ?? activeRestaurant.currency})
                                  </th>
                                  <th className="w-12 px-3 py-2 text-right">
                                    <span className="sr-only">Delete</span>
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-border/60">
                                {pagedItems.map(({ item, itemIdx }) => {
                                  const missingPrice =
                                    item.price === null || item.price === "";
                                  return (
                                    <tr
                                      key={itemIdx}
                                      className={`group transition-colors hover:bg-[#FAF6EF]/65 ${
                                        missingPrice
                                          ? "bg-destructive/[0.03]"
                                          : item.needs_review
                                            ? "bg-amber-500/[0.03]"
                                            : ""
                                      }`}
                                    >
                                      <td className="px-4 py-1.5 font-mono text-xs tabular-nums text-muted-foreground">
                                        {itemIdx + 1}
                                      </td>
                                      <td className="px-2 py-1.5">
                                        <div className="flex items-center gap-2">
                                          <Input
                                            aria-label="Item name"
                                            value={item.name}
                                            onChange={(e) =>
                                              updateItemField(catIdx, itemIdx, {
                                                name: e.target.value,
                                              })
                                            }
                                            className="h-8 border-transparent bg-transparent px-2 text-sm font-medium hover:border-input focus:border-input focus:bg-background"
                                          />
                                          {missingPrice && (
                                            <span className="shrink-0 rounded bg-destructive/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-destructive">
                                              Missing price
                                            </span>
                                          )}
                                        </div>
                                      </td>
                                      <td className="px-2 py-1.5">
                                        <DietarySelect
                                          value={item.dietary_label}
                                          onChange={(next) =>
                                            updateItemField(catIdx, itemIdx, {
                                              dietary_label: next,
                                            })
                                          }
                                        />
                                      </td>
                                      <td className="px-2 py-1.5 text-right">
                                        <Input
                                          aria-label="Price"
                                          value={item.price ?? ""}
                                          placeholder="0.00"
                                          onChange={(e) =>
                                            updateItemField(catIdx, itemIdx, {
                                              price: e.target.value || null,
                                            })
                                          }
                                          className={`ml-auto h-8 w-24 px-2 text-right font-mono text-sm font-medium tabular-nums ${
                                            missingPrice
                                              ? "border-destructive/60"
                                              : "border-transparent bg-transparent hover:border-input focus:border-input focus:bg-background"
                                          }`}
                                        />
                                      </td>
                                      <td className="px-3 py-1.5 text-right">
                                        <Button
                                          size="icon"
                                          variant="ghost"
                                          className="h-7 w-7 text-muted-foreground opacity-50 transition-opacity hover:text-destructive group-hover:opacity-100"
                                          aria-label={`Delete ${item.name}`}
                                          onClick={() =>
                                            removeItem(catIdx, itemIdx)
                                          }
                                        >
                                          <Trash2
                                            className="h-3.5 w-3.5"
                                            strokeWidth={1.5}
                                          />
                                        </Button>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>

                          {visibleItems.length > PAGE_SIZE && (
                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 bg-secondary/20 px-4 py-2.5 text-xs">
                              <span className="font-mono text-[11px] text-muted-foreground">
                                {showAll
                                  ? `Showing all ${visibleItems.length} items`
                                  : `Showing ${startIdx + 1}–${Math.min(
                                      startIdx + PAGE_SIZE,
                                      visibleItems.length,
                                    )} of ${visibleItems.length}`}
                              </span>
                              <div className="flex items-center gap-1.5">
                                {!showAll && (
                                  <>
                                    <Button
                                      type="button"
                                      size="icon"
                                      variant="outline"
                                      className="h-7 w-7 bg-card"
                                      disabled={currentPage <= 1}
                                      onClick={() =>
                                        setPageByCat((prev) => ({
                                          ...prev,
                                          [catIdx]: Math.max(1, currentPage - 1),
                                        }))
                                      }
                                      aria-label="Previous page"
                                    >
                                      <ChevronLeft className="h-3.5 w-3.5" />
                                    </Button>
                                    {Array.from(
                                      { length: totalPages },
                                      (_, p) => p + 1,
                                    ).map((pageNum) => (
                                      <button
                                        key={pageNum}
                                        type="button"
                                        onClick={() =>
                                          setPageByCat((prev) => ({
                                            ...prev,
                                            [catIdx]: pageNum,
                                          }))
                                        }
                                        className={`h-7 min-w-7 rounded-md border px-2 font-mono text-[11px] transition-colors ${
                                          currentPage === pageNum
                                            ? "border-foreground bg-foreground text-background"
                                            : "border-border bg-card text-muted-foreground hover:text-foreground"
                                        }`}
                                      >
                                        {pageNum}
                                      </button>
                                    ))}
                                    <Button
                                      type="button"
                                      size="icon"
                                      variant="outline"
                                      className="h-7 w-7 bg-card"
                                      disabled={currentPage >= totalPages}
                                      onClick={() =>
                                        setPageByCat((prev) => ({
                                          ...prev,
                                          [catIdx]: Math.min(
                                            totalPages,
                                            currentPage + 1,
                                          ),
                                        }))
                                      }
                                      aria-label="Next page"
                                    >
                                      <ChevronRight className="h-3.5 w-3.5" />
                                    </Button>
                                  </>
                                )}
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                                  onClick={() =>
                                    setShowAllByCat((prev) => ({
                                      ...prev,
                                      [catIdx]: !prev[catIdx],
                                    }))
                                  }
                                >
                                  {showAll ? "Paginate (10)" : "Show all"}
                                </Button>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
          </div>
        </div>
      )}
    </div>
  );
}
