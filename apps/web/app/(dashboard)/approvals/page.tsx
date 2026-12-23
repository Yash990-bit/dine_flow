"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckSquare, Clock } from "lucide-react";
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
import { listApprovals } from "@/lib/approval/api";
import type { ApprovalRequest, ApprovalStatus } from "@/types/approval";

export default function ApprovalsPage() {
  const { activeRestaurant } = useActiveRestaurant();
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([]);
  const [statusFilter, setStatusFilter] = useState<ApprovalStatus | "">("PENDING");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadApprovals = useCallback(async () => {
    if (!activeRestaurant) return;
    try {
      setLoading(true);
      setError(null);
      const res = await listApprovals(activeRestaurant.id, {
        status: statusFilter,
        page: 1,
        pageSize: 30,
      });
      setApprovals(res.items);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load approvals.",
      );
    } finally {
      setLoading(false);
    }
  }, [activeRestaurant, statusFilter]);

  useEffect(() => {
    void loadApprovals();
  }, [loadApprovals]);

  if (!activeRestaurant) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <CardTitle>No active restaurant</CardTitle>
          <CardDescription>
            Select a restaurant to review pending AI approval requests.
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
            Human Approvals
          </h1>
          <p className="text-sm text-muted-foreground">
            {activeRestaurant.name} &middot; Review and authorize AI-proposed
            database writes
          </p>
        </div>

        <select
          aria-label="Filter approvals by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ApprovalStatus | "")}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="PENDING">Pending</option>
          <option value="">All statuses</option>
          <option value="EXECUTED">Executed</option>
          <option value="REJECTED">Rejected</option>
          <option value="EXPIRED">Expired</option>
          <option value="FAILED">Failed</option>
        </select>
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
          {[1, 2].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : approvals.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckSquare className="h-4 w-4 text-primary" />
              No {statusFilter ? statusFilter.toLowerCase() : ""} approval
              requests
            </CardTitle>
            <CardDescription>
              Proposed changes from the AI Assistant appear here for human
              review before execution.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="space-y-3">
          {approvals.map((req) => (
            <Card key={req.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">
                      {req.human_readable_summary}
                    </span>
                    <Badge
                      variant={req.status === "EXECUTED" ? "default" : "outline"}
                    >
                      {req.status}
                    </Badge>
                    <Badge variant="secondary">{req.mcp_tool_name}</Badge>
                  </div>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    Expires {new Date(req.approval_expires_at).toLocaleString()}
                    &middot; Required role: {req.required_permission}
                  </p>
                </div>

                <Link href={`/approvals/${req.id}`}>
                  <Button size="sm">
                    {req.status === "PENDING" ? "Review & Decide" : "View Details"}
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
