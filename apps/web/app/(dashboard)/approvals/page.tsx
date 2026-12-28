"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  CheckSquare,
  Clock,
  FileText,
  ShieldCheck,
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
import { useActiveRestaurant } from "@/hooks/use-active-restaurant";
import { listApprovals } from "@/lib/approval/api";
import type { ApprovalRequest, ApprovalStatus } from "@/types/approval";

const STATUS_OPTIONS: CustomSelectOption[] = [
  { value: "PENDING", label: "Pending" },
  { value: "", label: "All statuses" },
  { value: "EXECUTED", label: "Executed" },
  { value: "REJECTED", label: "Rejected" },
  { value: "EXPIRED", label: "Expired" },
  { value: "FAILED", label: "Failed" },
];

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
    <div className="mx-auto max-w-5xl space-y-6 pb-8">
      {/* Editorial Header Banner */}
      <div className="relative rounded-2xl border border-border/80 bg-[#FFFEFC] p-5 shadow-[0_12px_34px_rgba(31,27,22,0.05)] sm:p-6">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <AuthCardWatercolor />
        </div>
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
              <ShieldCheck className="h-3 w-3" />
              Owner sign-off
            </span>
            <h1 className="mt-2 font-serif text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
              Human Approvals
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {activeRestaurant.name} &middot; Review and authorize AI-proposed
              menu updates before they go live
            </p>
          </div>

          <div className="w-44">
            <CustomSelect
              id="approval-status-filter"
              value={statusFilter}
              options={STATUS_OPTIONS}
              onChange={(val) => setStatusFilter(val as ApprovalStatus | "")}
            />
          </div>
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

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-xl bg-muted/70" />
          ))}
        </div>
      ) : approvals.length === 0 ? (
        <Card className="border-border/80 bg-card shadow-sm">
          <CardContent className="flex flex-col items-start justify-between gap-5 p-6 sm:flex-row sm:items-center">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                <CheckSquare className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-serif text-lg font-medium text-foreground">
                  No {statusFilter ? statusFilter.toLowerCase() : ""} approval
                  requests
                </h2>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
                  Proposed changes from the AI Assistant appear here for human
                  review before execution.
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Link href="/assistant">
                <Button size="sm" className="gap-1.5">
                  <Bot className="h-3.5 w-3.5" />
                  Open AI Assistant
                </Button>
              </Link>
              <Link href="/menu-extractions">
                <Button size="sm" variant="outline" className="gap-1.5">
                  <FileText className="h-3.5 w-3.5" />
                  View Extractions
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {approvals.map((req) => (
            <Card
              key={req.id}
              className="group border-border/80 bg-card shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md"
            >
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-foreground">
                      {req.human_readable_summary}
                    </span>
                    <Badge
                      variant={req.status === "EXECUTED" ? "default" : "outline"}
                      className="border-primary/25 bg-primary/10 text-primary"
                    >
                      {req.status}
                    </Badge>
                    <Badge variant="secondary" className="font-mono text-[11px]">
                      {req.mcp_tool_name}
                    </Badge>
                  </div>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="h-3.5 w-3.5 text-primary/70" />
                    Expires {new Date(req.approval_expires_at).toLocaleString()}
                    &middot; Required role: {req.required_permission}
                  </p>
                </div>

                <Link href={`/approvals/${req.id}`}>
                  <Button size="sm" className="gap-1.5">
                    {req.status === "PENDING" ? "Review & Decide" : "View Details"}
                    <ArrowRight className="h-3.5 w-3.5" />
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
