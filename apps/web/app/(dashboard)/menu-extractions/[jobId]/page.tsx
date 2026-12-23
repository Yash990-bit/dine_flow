"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
import {
  commitExtractionToDraftMenu,
  getExtractionFileUrl,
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

export default function ExtractionReviewPage() {
  const params = useParams<{ jobId: string }>();
  const router = useRouter();
  const jobId = params.jobId;
  const { activeRestaurant } = useActiveRestaurant();

  const [job, setJob] = useState<ExtractionJob | null>(null);
  const [draft, setDraft] = useState<ExtractedMenuDocument | null>(null);
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);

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

  const currentImage = job.images[activePageIndex];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/menu-extractions"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All extractions
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">
              Extraction Review
            </h1>
            <Badge
              variant={job.status === "COMPLETED" ? "default" : "outline"}
            >
              {job.status}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {job.completed_batches}/{job.batch_count} batches
            </span>
          </div>
        </div>

        {draft && job.status !== "COMPLETED" && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleSaveReview()}
              disabled={isSaving}
            >
              <Save className="h-4 w-4" />
              {isSaving ? "Saving..." : "Save Review"}
            </Button>
            <Button
              size="sm"
              onClick={() => void handleCommit()}
              disabled={isCommitting}
            >
              <CheckCircle2 className="h-4 w-4" />
              {isCommitting ? "Creating Draft..." : "Create Draft Menu"}
            </Button>
          </div>
        )}

        {job.approved_menu_id && (
          <Link href={`/menus/${job.approved_menu_id}`}>
            <Button size="sm">Open Created Draft Menu</Button>
          </Link>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {actionMsg && (
        <div className="rounded-md border border-primary/30 bg-primary/10 px-4 py-2 text-sm text-primary">
          {actionMsg}
        </div>
      )}

      {ACTIVE_POLL_STATUSES.has(job.status) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Processing menu with Qwen 3.8 27B Vision...
            </CardTitle>
            <CardDescription>
              Status: {job.status} &middot; {job.page_count} page(s) in{" "}
              {job.batch_count} batch(es). Checking automatically...
            </CardDescription>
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
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Uploaded Page Viewer */}
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="text-base">
                Uploaded Menu Pages ({job.images.length})
              </CardTitle>
              <div className="flex flex-wrap gap-1.5 pt-2">
                {job.images.map((img, idx) => (
                  <Button
                    key={img.id}
                    size="sm"
                    variant={idx === activePageIndex ? "default" : "outline"}
                    onClick={() => setActivePageIndex(idx)}
                  >
                    Page {img.page_order}
                  </Button>
                ))}
              </div>
            </CardHeader>
            <CardContent>
              {currentImage ? (
                <div className="space-y-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getExtractionFileUrl(
                      activeRestaurant.id,
                      job.id,
                      currentImage.id,
                    )}
                    alt={currentImage.original_filename}
                    className="w-full rounded-md border object-contain max-h-[650px]"
                  />
                  <p className="text-xs text-muted-foreground">
                    {currentImage.original_filename} ({currentImage.source_type})
                  </p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No image available.</p>
              )}
            </CardContent>
          </Card>

          {/* Right: Editable Structured Review */}
          <div className="space-y-4 lg:col-span-7">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Menu Metadata</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="rev_menu_name">Menu Name</Label>
                  <Input
                    id="rev_menu_name"
                    value={draft.menu_name ?? ""}
                    onChange={(e) =>
                      setDraft({ ...draft, menu_name: e.target.value || null })
                    }
                    placeholder="Lunch Menu"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rev_currency">Currency (ISO 4217)</Label>
                  <Input
                    id="rev_currency"
                    maxLength={3}
                    value={draft.currency ?? ""}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        currency: e.target.value.toUpperCase() || null,
                      })
                    }
                    placeholder={activeRestaurant.currency}
                  />
                </div>
              </CardContent>
            </Card>

            {draft.warnings.length > 0 && (
              <Card className="border-amber-500/40 bg-amber-500/5">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    Extraction Warnings ({draft.warnings.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1 text-xs">
                  {draft.warnings.map((w, i) => (
                    <p key={i}>
                      <strong>{w.code}:</strong> {w.message}
                    </p>
                  ))}
                </CardContent>
              </Card>
            )}

            {draft.categories.map((cat, catIdx) => (
              <Card key={`${cat.name}-${catIdx}`}>
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <div>
                    <CardTitle className="text-base">{cat.name}</CardTitle>
                    <CardDescription>
                      Page {cat.page_number} &middot; {cat.items.length} items
                    </CardDescription>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => addBlankItem(catIdx)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add item
                  </Button>
                </CardHeader>
                <CardContent className="space-y-3">
                  {cat.items.map((item, itemIdx) => {
                    const missingPrice = item.price === null || item.price === "";
                    return (
                      <div
                        key={itemIdx}
                        className={`space-y-2 rounded-md border p-3 ${
                          missingPrice || item.needs_review
                            ? "border-amber-500/50 bg-amber-500/5"
                            : ""
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="outline">p.{item.page_number}</Badge>
                            {missingPrice && (
                              <Badge variant="outline" className="border-destructive text-destructive">
                                Missing price
                              </Badge>
                            )}
                            {item.review_flags.map((flag) => (
                              <Badge key={flag} variant="secondary">
                                {flag}
                              </Badge>
                            ))}
                          </div>
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`Delete ${item.name}`}
                            onClick={() => removeItem(catIdx, itemIdx)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                          <div className="space-y-1 sm:col-span-2">
                            <Label className="text-xs">Item Name</Label>
                            <Input
                              value={item.name}
                              onChange={(e) =>
                                updateItemField(catIdx, itemIdx, {
                                  name: e.target.value,
                                })
                              }
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Price</Label>
                            <Input
                              value={item.price ?? ""}
                              placeholder="Required"
                              onChange={(e) =>
                                updateItemField(catIdx, itemIdx, {
                                  price: e.target.value || null,
                                })
                              }
                            />
                          </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                          <div className="space-y-1 sm:col-span-2">
                            <Label className="text-xs">Description</Label>
                            <Input
                              value={item.description ?? ""}
                              onChange={(e) =>
                                updateItemField(catIdx, itemIdx, {
                                  description: e.target.value || null,
                                })
                              }
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Dietary Label</Label>
                            <select
                              value={item.dietary_label}
                              onChange={(e) =>
                                updateItemField(catIdx, itemIdx, {
                                  dietary_label: e.target.value,
                                })
                              }
                              className="h-10 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                            >
                              <option value="unknown">Unknown</option>
                              <option value="vegetarian">Vegetarian</option>
                              <option value="non_vegetarian">Non-Vegetarian</option>
                              <option value="vegan">Vegan</option>
                              <option value="gluten_free">Gluten-Free</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
