import type { PaginatedResponse } from "@/types/restaurant";

export interface AgentActivityStep {
  step: string;
  label?: string;
  status?: string;
}

export interface AgentExecution {
  id: string;
  restaurant_id: string;
  conversation_id: string;
  intent: string | null;
  status: "RUNNING" | "AWAITING_APPROVAL" | "COMPLETED" | "REJECTED" | "FAILED";
  user_message: string;
  tool_calls_summary: AgentActivityStep[];
  token_usage: Record<string, number>;
  final_summary: string | null;
  error_code: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface AssistantChatResponse {
  conversation_id: string;
  thread_id: string;
  execution: AgentExecution;
  reply: string;
  detected_intent: string | null;
  activity_steps: AgentActivityStep[];
  duplicate_candidates: Array<Record<string, unknown>>;
  extraction_summary: Record<string, unknown> | null;
  approval_request_id: string | null;
  pending_approval: Record<string, unknown> | null;
}

export interface AgentConversation {
  id: string;
  restaurant_id: string;
  user_id: string;
  title: string;
  thread_id: string;
  created_at: string;
  updated_at: string;
}

export interface AgentConversationDetail {
  conversation: AgentConversation;
  executions: AgentExecution[];
}

export type AgentConversationList = PaginatedResponse<AgentConversation>;
