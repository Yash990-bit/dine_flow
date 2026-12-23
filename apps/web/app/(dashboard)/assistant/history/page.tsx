"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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
  getAssistantConversationDetail,
  listAssistantConversations,
} from "@/lib/assistant/api";
import type {
  AgentConversation,
  AgentConversationDetail,
} from "@/types/assistant";

export default function AgentHistoryPage() {
  const { activeRestaurant } = useActiveRestaurant();
  const [conversations, setConversations] = useState<AgentConversation[]>([]);
  const [selected, setSelected] = useState<AgentConversationDetail | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!activeRestaurant) return;
    const controller = new AbortController();
    async function load() {
      try {
        setLoading(true);
        const res = await listAssistantConversations(
          activeRestaurant!.id,
          1,
          25,
          controller.signal,
        );
        setConversations(res.items);
        setSelected(null);
      } catch (err) {
        if (!controller.signal.aborted) {
          console.error("Failed to load conversation history:", err);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [activeRestaurant]);

  async function openConversation(convId: string) {
    if (!activeRestaurant) return;
    const detail = await getAssistantConversationDetail(
      activeRestaurant.id,
      convId,
    );
    setSelected(detail);
  }

  if (!activeRestaurant) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <CardTitle>No active restaurant</CardTitle>
          <CardDescription>
            Select a restaurant to view its agent execution history.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Agent Activity History
          </h1>
          <p className="text-sm text-muted-foreground">
            Persisted LangGraph conversations and execution audit trail for{" "}
            {activeRestaurant.name}
          </p>
        </div>
        <Link href="/assistant">
          <Button size="sm">Open AI Assistant</Button>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="text-base">Conversations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {loading ? (
              <div className="h-24 animate-pulse rounded bg-muted" />
            ) : conversations.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No assistant conversations yet.
              </p>
            ) : (
              conversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => void openConversation(conv.id)}
                  className={`w-full rounded-md border p-3 text-left text-sm transition-colors ${
                    selected?.conversation.id === conv.id
                      ? "border-primary bg-primary/5"
                      : "hover:bg-accent"
                  }`}
                >
                  <p className="truncate font-medium">{conv.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(conv.updated_at).toLocaleString()}
                  </p>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="text-base">Execution Trace</CardTitle>
          </CardHeader>
          <CardContent>
            {!selected ? (
              <p className="text-sm text-muted-foreground">
                Select a conversation on the left to inspect its execution steps.
              </p>
            ) : (
              <div className="space-y-4">
                {selected.executions.map((exec) => (
                  <div key={exec.id} className="space-y-2 rounded-md border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline">{exec.intent ?? "unknown"}</Badge>
                      <Badge
                        variant={
                          exec.status === "COMPLETED" ? "default" : "outline"
                        }
                      >
                        {exec.status}
                      </Badge>
                    </div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Prompt: {exec.user_message}
                    </p>
                    <p className="text-sm">{exec.final_summary}</p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {exec.tool_calls_summary.map((step, i) => (
                        <Badge key={i} variant="secondary" className="text-[10px]">
                          {step.label ?? step.step}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
