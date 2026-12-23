import { apiFetch } from "@/lib/api/client";
import type {
  ApprovalDecisionResponse,
  ApprovalListResponse,
  ApprovalRequest,
  ApprovalStatus,
} from "@/types/approval";

export async function listApprovals(
  restaurantId: string,
  params: { status?: ApprovalStatus | ""; page?: number; pageSize?: number } = {},
  signal?: AbortSignal,
): Promise<ApprovalListResponse> {
  const qs = new URLSearchParams();
  if (params.status) qs.set("status", params.status);
  qs.set("page", String(params.page ?? 1));
  qs.set("page_size", String(params.pageSize ?? 25));

  return apiFetch<ApprovalListResponse>(
    `/restaurants/${restaurantId}/approvals?${qs.toString()}`,
    { method: "GET", signal },
  );
}

export async function getApproval(
  restaurantId: string,
  approvalId: string,
  signal?: AbortSignal,
): Promise<ApprovalRequest> {
  return apiFetch<ApprovalRequest>(
    `/restaurants/${restaurantId}/approvals/${approvalId}`,
    { method: "GET", signal },
  );
}

export async function decideApproval(
  restaurantId: string,
  approvalId: string,
  decision: "approve" | "reject",
  reason?: string,
): Promise<ApprovalDecisionResponse> {
  return apiFetch<ApprovalDecisionResponse>(
    `/restaurants/${restaurantId}/approvals/${approvalId}/decision`,
    {
      method: "POST",
      body: { decision, reason: reason?.trim() || null },
    },
  );
}
