"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Clock,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import { AuthCardWatercolor } from "@/components/auth/auth-card-watercolor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CustomSelect,
  type CustomSelectOption,
} from "@/components/ui/custom-select";
import { ApiClientError } from "@/lib/api/client";
import { decideApproval, listApprovals } from "@/lib/approval/api";
import type { ApprovalRequest, ApprovalStatus } from "@/types/approval";

const STATUS_OPTIONS: CustomSelectOption[] = [
  { value: "PENDING", label: "Pending" },
  { value: "", label: "All statuses" },
  { value: "EXECUTED", label: "Executed" },
  { value: "REJECTED", label: "Rejected" },
];

interface AssistantApprovalsModalProps {
  open: boolean;
  onClose: () => void;
  restaurantId: string;
  restaurantName: string;
  initialApprovalId?: string | null;
}

export function AssistantApprovalsModal({
  open,
  onClose,
  restaurantId,
  restaurantName,
  initialApprovalId,
}: AssistantApprovalsModalProps) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [statusFilter, setStatusFilter] = useState<ApprovalStatus | "">(
    "PENDING",
  );
  const [items, setItems] = useState<ApprovalRequest[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [decidingId, setDecidingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!restaurantId) return;
    try {
      setLoading(true);
      setError(null);
      const res = await listApprovals(restaurantId, {
        status: statusFilter,
        page: 1,
        pageSize: 20,
      });
      setItems(res.items);
      if (initialApprovalId) {
        setSelectedId(initialApprovalId);
      } else if (res.items[0]) {
        setSelectedId((prev) => prev ?? res.items[0]!.id);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load approvals.",
      );
    } finally {
      setLoading(false);
    }
  }, [restaurantId, statusFilter, initialApprovalId]);

  useEffect(() => {
    if (open) {
      setMounted(true);
      setFeedback(null);
      setError(null);
      void load();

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
  }, [open, mounted, load, onClose]);

  async function handleDecision(
    approvalId: string,
    decision: "approve" | "reject",
  ) {
    setError(null);
    setFeedback(null);
    try {
      setDecidingId(approvalId);
      await decideApproval(restaurantId, approvalId, decision);
      setFeedback(
        decision === "approve"
          ? "Approved and applied to live menu."
          : "Proposal rejected.",
      );
      await load();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to submit decision.",
      );
    } finally {
      setDecidingId(null);
    }
  }

  if (!mounted) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AI Approvals"
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 transition-[opacity,background-color,backdrop-filter] duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible
          ? "bg-foreground/25 backdrop-blur-[6px] opacity-100"
          : "bg-foreground/0 backdrop-blur-0 opacity-0"
      }`}
      onClick={onClose}
    >
      <div
        className={`relative w-full max-w-2xl rounded-2xl border border-border bg-[#FFFEFC] p-6 shadow-[0_28px_70px_rgba(31,27,22,0.22)] transition-[transform,opacity] duration-[580ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform sm:p-7 ${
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
          aria-label="Close approvals"
          className="absolute right-4 top-4 z-10 inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary/80 hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3 pr-8">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
                <ShieldCheck className="h-3 w-3" />
                Owner sign-off
              </span>
              <h2 className="mt-2 font-serif text-2xl font-medium tracking-tight text-foreground">
                AI Approvals
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {restaurantName} &middot; Authorize AI-proposed menu updates
                before they go live.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-36">
                <CustomSelect
                  id="modal-approval-status"
                  value={statusFilter}
                  options={STATUS_OPTIONS}
                  onChange={(val) =>
                    setStatusFilter(val as ApprovalStatus | "")
                  }
                />
              </div>
              <Button
                type="button"
                size="icon"
                variant="outline"
                className="h-9 w-9 bg-card/90"
                onClick={() => void load()}
                aria-label="Refresh approvals"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
              </Button>
            </div>
          </div>

          {feedback && (
            <div className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-medium text-primary">
              {feedback}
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

          <div className="max-h-[360px] space-y-2.5 overflow-y-auto pr-1">
            {loading ? (
              <div className="space-y-2">
                {[1, 2].map((n) => (
                  <div
                    key={n}
                    className="h-20 animate-pulse rounded-xl bg-muted/70"
                  />
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-card/70 p-6 text-center">
                <p className="font-serif text-base font-medium text-foreground">
                  No {statusFilter ? statusFilter.toLowerCase() : ""} approval
                  requests
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Ask the AI Assistant to propose a price or menu update—it will
                  appear right here for your sign-off.
                </p>
              </div>
            ) : (
              items.map((req) => {
                const isExpanded = selectedId === req.id;
                const isPending = req.status === "PENDING";
                return (
                  <div
                    key={req.id}
                    className={`rounded-xl border bg-card/90 p-3.5 transition-all ${
                      isExpanded
                        ? "border-primary/40 shadow-sm"
                        : "border-border/80 hover:border-primary/25"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedId(isExpanded ? null : req.id)
                        }
                        className="flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-foreground">
                            {req.human_readable_summary}
                          </span>
                          <Badge
                            variant={
                              req.status === "EXECUTED" ? "default" : "outline"
                            }
                            className="border-primary/25 bg-primary/10 text-[10px] text-primary"
                          >
                            {req.status}
                          </Badge>
                        </div>
                        <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                          <Clock className="h-3 w-3 text-primary/70" />
                          Expires{" "}
                          {new Date(req.approval_expires_at).toLocaleString()}{" "}
                          &middot; Role: {req.required_permission}
                        </p>
                      </button>

                      {isPending ? (
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs"
                            disabled={decidingId === req.id}
                            onClick={() => void handleDecision(req.id, "reject")}
                          >
                            Reject
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            className="h-8 gap-1 text-xs"
                            disabled={decidingId === req.id}
                            onClick={() =>
                              void handleDecision(req.id, "approve")
                            }
                          >
                            <Check className="h-3.5 w-3.5" />
                            {decidingId === req.id ? "Applying..." : "Approve"}
                          </Button>
                        </div>
                      ) : (
                        <Link href={`/approvals/${req.id}`}>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 gap-1 text-xs"
                          >
                            Details
                            <ArrowRight className="h-3 w-3" />
                          </Button>
                        </Link>
                      )}
                    </div>

                    {isExpanded && (
                      <div className="mt-3 grid gap-2 border-t border-border/60 pt-2.5 text-[11px] sm:grid-cols-2">
                        <div className="rounded-lg bg-secondary/40 p-2">
                          <p className="font-mono text-[10px] uppercase text-muted-foreground">
                            Current
                          </p>
                          <pre className="mt-1 overflow-x-auto font-mono text-foreground/80">
                            {JSON.stringify(req.current_values ?? {}, null, 2)}
                          </pre>
                        </div>
                        <div className="rounded-lg bg-primary/5 p-2">
                          <p className="font-mono text-[10px] uppercase text-primary">
                            Proposed
                          </p>
                          <pre className="mt-1 overflow-x-auto font-mono text-foreground">
                            {JSON.stringify(req.proposed_values ?? {}, null, 2)}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between border-t border-border/70 pt-3">
            <Link
              href="/approvals"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              Open full approvals queue
              <ArrowRight className="h-3 w-3" />
            </Link>
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
