"use client";

import { useState } from "react";
import Link from "next/link";
import { Bot, Send, Sparkles } from "lucide-react";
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
import { useActiveRestaurant } from "@/hooks/use-active-restaurant";
import { ApiClientError } from "@/lib/api/client";
import { sendAssistantMessage } from "@/lib/assistant/api";
import type { AgentActivityStep } from "@/types/assistant";

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
  intent?: string | null;
  steps?: AgentActivityStep[];
  duplicatesCount?: number;
  approvalRequestId?: string | null;
  pendingApproval?: Record<string, unknown> | null;
}

const QUICK_PROMPTS = [
  "Show my restaurant's available menu items.",
  "Analyze my latest uploaded menu.",
  "Check for duplicate menu items.",
  "Show my menu and category statistics.",
];

export default function AssistantPage() {
  const { activeRestaurant } = useActiveRestaurant();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitPrompt(text: string) {
    if (!activeRestaurant || !text.trim()) return;
    const message = text.trim();
    setError(null);
    setInput("");
    setTurns((prev) => [...prev, { role: "user", content: message }]);

    try {
      setIsSending(true);
      const res = await sendAssistantMessage(activeRestaurant.id, {
        message,
        conversation_id: conversationId,
      });
      setConversationId(res.conversation_id);
      setTurns((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.reply,
          intent: res.detected_intent,
          steps: res.activity_steps,
          duplicatesCount: res.duplicate_candidates.length,
          approvalRequestId: res.approval_request_id,
          pendingApproval: res.pending_approval,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to get a response from the AI assistant.",
      );
    } finally {
      setIsSending(false);
    }
  }

  if (!activeRestaurant) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <CardTitle>No active restaurant</CardTitle>
          <CardDescription>
            Select or create a restaurant to use the DineFlow AI Assistant.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/onboarding">
            <Button>Onboard restaurant</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Restaurant Operations AI Assistant
          </h1>
          <p className="text-sm text-muted-foreground">
            LangGraph stateful assistant scoped to{" "}
            <span className="font-medium text-foreground">
              {activeRestaurant.name}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          {conversationId && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setConversationId(null);
                setTurns([]);
              }}
            >
              New thread
            </Button>
          )}
          <Link href="/assistant/history">
            <Button variant="outline" size="sm">
              Activity history
            </Button>
          </Link>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-primary" />
            Quick Operations Prompts
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((prompt) => (
            <Button
              key={prompt}
              type="button"
              variant="outline"
              size="sm"
              disabled={isSending}
              onClick={() => void submitPrompt(prompt)}
            >
              {prompt}
            </Button>
          ))}
        </CardContent>
      </Card>

      <Card className="flex min-h-[420px] flex-col justify-between">
        <CardContent className="flex-1 space-y-4 p-6">
          {turns.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center text-center text-muted-foreground">
              <Bot className="mb-3 h-10 w-10 text-primary/60" />
              <p className="text-sm font-medium text-foreground">
                Ask about your menus, extracted drafts, duplicates, or stats
              </p>
              <p className="mt-1 max-w-md text-xs">
                Every request runs through verified restaurant authorization and
                structured LangGraph nodes.
              </p>
            </div>
          ) : (
            turns.map((turn, idx) => (
              <div
                key={idx}
                className={`flex flex-col gap-2 ${
                  turn.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-lg px-4 py-3 text-sm ${
                    turn.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "border bg-muted/40 text-foreground"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{turn.content}</p>
                </div>

                {turn.role === "assistant" && turn.approvalRequestId && (
                  <div className="w-full max-w-[85%] rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        Human Approval Required (
                        {String(turn.pendingApproval?.mcp_tool_name ?? "write")})
                      </span>
                      <Link href={`/approvals/${turn.approvalRequestId}`}>
                        <Button size="sm" variant="default">
                          Review &amp; Approve
                        </Button>
                      </Link>
                    </div>
                  </div>
                )}

                {turn.role === "assistant" && turn.steps && turn.steps.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pl-1">
                    {turn.intent && (
                      <Badge variant="default" className="text-[10px]">
                        {turn.intent}
                      </Badge>
                    )}
                    {turn.steps.map((s, si) => (
                      <Badge key={si} variant="outline" className="text-[10px]">
                        {s.label ?? s.step}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}

          {isSending && (
            <div className="text-xs text-muted-foreground">
              Executing LangGraph workflow...
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </div>
          )}
        </CardContent>

        <div className="border-t p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitPrompt(input);
            }}
            className="flex gap-2"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask DineFlow AI about your menus or uploaded drafts..."
              disabled={isSending}
            />
            <Button type="submit" disabled={isSending || !input.trim()}>
              <Send className="h-4 w-4" />
              Send
            </Button>
          </form>
        </div>
      </Card>
    </div>
  );
}
