"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, RefreshCw } from "lucide-react";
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
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Menu Extractions
          </h1>
          <p className="text-sm text-muted-foreground">
            {activeRestaurant.name} &middot; Track AI digitization jobs and
            review drafts
          </p>
        </div>
        <Link href="/menus/import">
          <Button size="sm">
            <Plus className="h-4 w-4" />
            New AI import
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

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-20 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">No extraction jobs yet</CardTitle>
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
            <Card key={job.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">
                      {job.target_menu_name || `Extraction ${job.id.slice(0, 8)}`}
                    </span>
                    <Badge
                      variant={
                        job.status === "COMPLETED"
                          ? "default"
                          : "outline"
                      }
                    >
                      {job.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {job.page_count} page(s) &middot; {job.completed_batches}/
                    {job.batch_count} batches &middot;{" "}
                    {new Date(job.created_at).toLocaleString()}
                  </p>
                  {job.error_message && (
                    <p className="text-xs text-destructive">{job.error_message}</p>
                  )}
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
                    <Button size="sm">
                      {job.status === "COMPLETED" ? "View" : "Open review"}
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
