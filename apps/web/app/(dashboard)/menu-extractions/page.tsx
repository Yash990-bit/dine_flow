"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, FileText, Plus, RefreshCw, ScanLine, Sparkles } from "lucide-react";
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
import { useActiveRestaurant } from "@/hooks/use-active-restaurant";
import {
  listExtractionJobs,
  retryExtractionJob,
} from "@/lib/extraction/api";
import type { ExtractionJob } from "@/types/extraction";

function formatJobStatus(status: string) {
  switch (status) {
    case "NEEDS_REVIEW":
      return "Ready for review";
    case "COMPLETED":
      return "Draft created";
    case "PROCESSING":
      return "Extracting";
    case "QUEUED":
      return "Queued";
    case "FAILED":
      return "Failed";
    default:
      return status;
  }
}

export default function MenuExtractionsPage() {
  const { activeRestaurant } = useActiveRestaurant();
  const [jobs, setJobs] = useState<ExtractionJob[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadJobs = useCallback(async () => {
    if (!activeRestaurant) return;
    try {
      setLoading(true);
      setError(null);
      const res = await listExtractionJobs(activeRestaurant.id);
      setJobs(res.items);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load extraction jobs.",
      );
    } finally {
      setLoading(false);
    }
  }, [activeRestaurant]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  async function handleRetry(jobId: string) {
    if (!activeRestaurant) return;
    await retryExtractionJob(activeRestaurant.id, jobId);
    await loadJobs();
  }

  if (!activeRestaurant) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <CardTitle>No active restaurant</CardTitle>
          <CardDescription>
            Select a restaurant to view its AI menu extraction jobs.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-8">
      <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-[#FFFEFC] p-6 shadow-[0_12px_34px_rgba(31,27,22,0.05)]">
        <AuthCardWatercolor />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
              <Sparkles className="h-3 w-3" />
              AI digitization history
            </span>
            <h1 className="mt-2 font-serif text-3xl font-medium tracking-tight">
              Menu Extractions
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {activeRestaurant.name} &middot; Track AI digitization jobs and
              review drafts
            </p>
          </div>
          <Link href="/menus/import" className="group relative inline-block">
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-lg border border-foreground bg-primary opacity-0 transition-[transform,opacity] duration-200 ease-out group-hover:translate-x-1 group-hover:translate-y-1 group-hover:opacity-100 group-active:translate-x-0 group-active:translate-y-0"
            />
            <span className="relative inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-foreground bg-foreground px-4 text-xs font-medium text-background transition-transform duration-200 ease-out group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 group-active:translate-x-0 group-active:translate-y-0">
              <Plus className="h-3.5 w-3.5" />
              New AI import
            </span>
          </Link>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <span>{error}</span>
          <Button
            size="sm"
            variant="outline"
            className="h-8 bg-card text-xs"
            onClick={() => void loadJobs()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-20 animate-pulse rounded-xl bg-muted/70" />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <Card className="border-border/80 bg-card shadow-sm">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ScanLine className="h-5 w-5" />
            </div>
            <CardTitle className="font-serif text-xl font-medium">
              No extraction jobs yet
            </CardTitle>
            <CardDescription>
              Upload a menu photo or PDF to extract items automatically.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/menus/import">
              <Button size="sm">Import menu</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => (
            <Card
              key={job.id}
              className="group border-border/80 bg-card shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md"
            >
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-foreground">
                        {job.target_menu_name ||
                          `Extraction ${job.id.slice(0, 8)}`}
                      </span>
                      <Badge
                        variant={
                          job.status === "COMPLETED" ? "default" : "outline"
                        }
                        className="border-primary/25 bg-primary/10 text-primary"
                      >
                        {formatJobStatus(job.status)}
                      </Badge>
                    </div>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {job.page_count} page(s) &middot; {job.completed_batches}/
                      {job.batch_count} batches &middot;{" "}
                      {new Date(job.created_at).toLocaleString()}
                    </p>
                    {job.error_message && (
                      <p className="text-xs text-destructive">
                        {job.error_message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {(job.status === "FAILED" ||
                    job.status === "PARTIALLY_COMPLETED") && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleRetry(job.id)}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Retry
                    </Button>
                  )}
                  <Link href={`/menu-extractions/${job.id}`}>
                    <Button size="sm" className="gap-1.5">
                      {job.status === "COMPLETED" ? "View" : "Open review"}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
