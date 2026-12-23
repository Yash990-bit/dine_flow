import type { PaginatedResponse } from "@/types/restaurant";

export type ApprovalStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "EXPIRED"
  | "EXECUTING"
  | "EXECUTED"
  | "FAILED"
  | "CANCELLED";

export interface ApprovalRequest {
  id: string;
  restaurant_id: string;
  conversation_id: string;
  execution_id: string;
  requester_user_id: string;
  approved_by_user_id: string | null;
  operation_type: string;
  mcp_tool_name: string;
  target_entity_type: string;
  target_entity_id: string | null;
  human_readable_summary: string;
  reason: string | null;
  risk_level: string;
  required_permission: string;
  current_values: Record<string, unknown>;
  proposed_values: Record<string, unknown>;
  status: ApprovalStatus;
  rejection_reason: string | null;
  approval_expires_at: string;
  decision_at: string | null;
  executed_at: string | null;
  execution_result: Record<string, unknown> | null;
  failure_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApprovalDecisionResponse {
  approval: ApprovalRequest;
  execution_status: string;
  reply: string;
}

export type ApprovalListResponse = PaginatedResponse<ApprovalRequest>;
