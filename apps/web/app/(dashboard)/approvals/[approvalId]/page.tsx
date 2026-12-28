"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, ShieldAlert, XCircle } from "lucide-react";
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
import { decideApproval, getApproval } from "@/lib/approval/api";
import type { ApprovalRequest } from "@/types/approval";

export default function ApprovalDetailPage() {
  const params = useParams<{ approvalId: string }>();
  const approvalId = params.approvalId;
  const { activeRestaurant } = useActiveRestaurant();

  const [approval, setApproval] = useState<ApprovalRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [decisionReply, setDecisionReply] = useState<string | null>(null);

  const canApprove =
    activeRestaurant?.role === "OWNER" || activeRestaurant?.role === "MANAGER";

  const load = useCallback(async () => {
    if (!activeRestaurant) return;
    try {
      setLoading(true);
      setError(null);
      const data = await getApproval(activeRestaurant.id, approvalId);
      setApproval(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load approval request.",
      );
    } finally {
      setLoading(false);
    }
  }, [activeRestaurant, approvalId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleDecision(decision: "approve" | "reject") {
    if (!activeRestaurant || !approval) return;
    setError(null);
    setDecisionReply(null);
    try {
      setIsSubmitting(true);
      const res = await decideApproval(
        activeRestaurant.id,
        approval.id,
        decision,
        decision === "reject" ? rejectReason : undefined,
      );
      setApproval(res.approval);
      setDecisionReply(res.reply);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to submit approval decision.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="h-8 w-56 animate-pulse rounded bg-muted" />
        <div className="h-64 animate-pulse rounded-lg bg-muted" />
      </div>
    );
  }

  if (!activeRestaurant || !approval) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <CardTitle>Approval request unavailable</CardTitle>
          <CardDescription>{error ?? "Request not found."}</CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/approvals">
            <Button variant="outline">Back to approvals</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const isExpired =
    approval.status === "EXPIRED" ||
    (approval.status === "PENDING" &&
      new Date(approval.approval_expires_at).getTime() < Date.now());

  const diffKeys = Array.from(
    new Set([
      ...Object.keys(approval.current_values || {}),
      ...Object.keys(approval.proposed_values || {}),
    ]),
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1">
        <Link
          href="/approvals"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All approvals
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">
            {approval.human_readable_summary}
          </h1>
          <Badge variant={approval.status === "EXECUTED" ? "default" : "outline"}>
            {approval.status}
          </Badge>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {decisionReply && (
        <div className="rounded-md border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-primary">
          {decisionReply}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Proposed Changes (Before / After)</CardTitle>
          <CardDescription>
            Tool: <code>{approval.mcp_tool_name}</code> &middot; Risk:{" "}
            {approval.risk_level} &middot; Required role:{" "}
            {approval.required_permission}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5">Field</th>
                  <th className="px-4 py-2.5">Current</th>
                  <th className="px-4 py-2.5">Proposed</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {diffKeys.map((key) => (
                  <tr key={key}>
                    <td className="px-4 py-2.5 font-medium">{key}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {String(approval.current_values[key] ?? "—")}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-primary">
                      {String(approval.proposed_values[key] ?? "—")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {approval.reason && (
            <p className="text-xs text-muted-foreground">
              <strong>Original request:</strong> {approval.reason}
            </p>
          )}

          <p className="text-xs text-muted-foreground">
            Expires: {new Date(approval.approval_expires_at).toLocaleString()}
          </p>
        </CardContent>
      </Card>

      {approval.status === "PENDING" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldAlert className="h-4 w-4 text-primary" />
              Human Decision Required
            </CardTitle>
            <CardDescription>
              {canApprove
                ? "Approving will immediately apply this proposed update to your live restaurant menu."
                : "Only restaurant OWNERs or MANAGERs can approve or reject this request."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reject_reason">Rejection reason (optional)</Label>
              <Input
                id="reject_reason"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Not required at the moment"
                disabled={!canApprove || isExpired || isSubmitting}
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                onClick={() => void handleDecision("approve")}
                disabled={!canApprove || isExpired || isSubmitting}
              >
                <CheckCircle2 className="h-4 w-4" />
                {isSubmitting ? "Executing..." : "Approve & Execute"}
              </Button>
              <Button
                variant="destructive"
                onClick={() => void handleDecision("reject")}
                disabled={!canApprove || isExpired || isSubmitting}
              >
                <XCircle className="h-4 w-4" />
                Reject
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {approval.failure_reason && (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle className="text-base text-destructive">
              Execution Failure
            </CardTitle>
            <CardDescription>{approval.failure_reason}</CardDescription>
          </CardHeader>
        </Card>
      )}
    </div>
  );
}
