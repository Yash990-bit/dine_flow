import { apiFetch } from "@/lib/api/client";
import type {
  AgentConversationDetail,
  AgentConversationList,
  AssistantChatResponse,
} from "@/types/assistant";

export async function sendAssistantMessage(
  restaurantId: string,
  payload: {
    message: string;
    conversation_id?: string | null;
    extraction_job_id?: string | null;
  },
): Promise<AssistantChatResponse> {
  return apiFetch<AssistantChatResponse>(
    `/restaurants/${restaurantId}/assistant/chat`,
    {
      method: "POST",
      body: payload,
    },
  );
}

export async function listAssistantConversations(
  restaurantId: string,
  page = 1,
  pageSize = 20,
  signal?: AbortSignal,
): Promise<AgentConversationList> {
  return apiFetch<AgentConversationList>(
    `/restaurants/${restaurantId}/assistant/conversations?page=${page}&page_size=${pageSize}`,
    { method: "GET", signal },
  );
}

export async function getAssistantConversationDetail(
  restaurantId: string,
  conversationId: string,
  signal?: AbortSignal,
): Promise<AgentConversationDetail> {
  return apiFetch<AgentConversationDetail>(
    `/restaurants/${restaurantId}/assistant/conversations/${conversationId}`,
    { method: "GET", signal },
  );
}
