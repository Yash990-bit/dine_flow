"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronDown,
  History,
  Loader2,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { AuthCardWatercolor } from "@/components/auth/auth-card-watercolor";
import { AssistantApprovalsModal } from "@/components/approval/assistant-approvals-modal";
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

function humanizeStepLabel(raw: string, restaurantName: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes("verified restaurant permissions")) {
    return `Confirmed your owner access to ${restaurantName}`;
  }
  if (lower.startsWith("loaded ") && !lower.includes("extraction")) {
    return `Opened ${restaurantName} workspace`;
  }
  if (lower.startsWith("classified intent:")) {
    const intent = raw.split(":")[1]?.trim() ?? "";
    const intentMap: Record<string, string> = {
      menu_lookup: "Understood request: Check available dishes",
      duplicate_check: "Understood request: Scan for duplicate dishes",
      extraction_analysis: "Understood request: Analyze uploaded menu",
      menu_stats: "Understood request: Summarize menu statistics",
      price_update: "Understood request: Prepare price update",
    };
    return intentMap[intent] ?? "Understood your menu request";
  }
  if (lower.includes("planned workflow steps")) {
    return "Prepared action plan for your menu";
  }
  if (lower.includes("loaded extraction job")) {
    return "Opened your latest uploaded menu draft";
  }
  if (lower.includes("analyzed extracted menu draft")) {
    return "Reviewed extracted dishes and prices";
  }
  if (lower.includes("mcp: get_existing_menu")) {
    return "Checked your live restaurant menu catalog";
  }
  if (lower.includes("mcp: check_duplicate_items")) {
    const match = raw.match(/\(([^)]+)\)/);
    return match
      ? `Checked for duplicate dishes (${match[1]})`
      : "Checked for duplicate dishes";
  }
  if (lower.includes("mcp: get_menu_stats")) {
    return "Calculated menu and category totals";
  }
  if (lower.includes("validated operational data")) {
    return "Verified final results";
  }
  return raw.replace(/^MCP:\s*/i, "").replace(/_/g, " ");
}

function renderInlineBold(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function FormattedReply({ content }: { content: string }) {
  // Normalize inline " * **" bullets that sometimes arrive on a single line
  const normalized = content
    .replace(/\s+\*\s+\*\*/g, "\n* **")
    .replace(/\s+\*\*Details:\*\*\s*/g, "\n\n**Details:**\n");

  const lines = normalized.split("\n").filter((l) => l.trim().length > 0);

  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-foreground/90">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (trimmed.startsWith("* ") || trimmed.startsWith("- ")) {
          const itemText = trimmed.slice(2).trim();
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/70" />
              <span>{renderInlineBold(itemText)}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineBold(trimmed)}</p>;
      })}
    </div>
  );
}

export default function AssistantPage() {
  const { activeRestaurant } = useActiveRestaurant();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [expandedSteps, setExpandedSteps] = useState<Record<number, boolean>>(
    {},
  );
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [approvalsOpen, setApprovalsOpen] = useState(false);
  const [focusApprovalId, setFocusApprovalId] = useState<string | null>(null);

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
    <>
      <div
        className={`mx-auto max-w-4xl space-y-5 pb-8 transition-[transform,opacity] duration-[680ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
          approvalsOpen ? "scale-[0.975] opacity-80" : "scale-100 opacity-100"
        }`}
      >
      {/* Editorial Header */}
      <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-[#FFFEFC] p-5 shadow-[0_12px_34px_rgba(31,27,22,0.05)] sm:p-6">
        <AuthCardWatercolor />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
              <Sparkles className="h-3 w-3" />
              Smart menu assistant
            </span>
            <h1 className="mt-2 font-serif text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
              Restaurant Operations AI Assistant
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Ask about menus, duplicate dishes, or price updates for{" "}
              <span className="font-medium text-foreground">
                {activeRestaurant.name}
              </span>
              .
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {conversationId && (
              <Button
                variant="outline"
                size="sm"
                className="bg-card/90"
                onClick={() => {
                  setConversationId(null);
                  setTurns([]);
                  setExpandedSteps({});
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                New thread
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="bg-card/90"
              onClick={() => {
                setFocusApprovalId(null);
                setApprovalsOpen(true);
              }}
            >
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              Approvals
            </Button>
            <Link href="/assistant/history">
              <Button variant="outline" size="sm" className="bg-card/90">
                <History className="h-3.5 w-3.5" />
                Activity history
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Quick Prompts */}
      <Card className="border-border/80 bg-card shadow-sm">
        <CardHeader className="pb-2.5 pt-4">
          <CardTitle className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Quick Operations Prompts
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2 pb-4">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isSending}
              onClick={() => void submitPrompt(prompt)}
              className="rounded-lg border border-border/80 bg-background/70 px-3 py-1.5 text-xs font-medium text-foreground/90 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:bg-[#FAF6EF] hover:shadow-xs disabled:pointer-events-none disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </CardContent>
      </Card>

      {/* Conversation Surface */}
      <Card className="flex min-h-[420px] flex-col justify-between border-border/80 bg-card shadow-sm">
        <CardContent className="flex-1 space-y-5 p-5 sm:p-6">
          {turns.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center text-center text-muted-foreground">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
                <Bot className="h-6 w-6" />
              </div>
              <p className="font-serif text-lg font-medium text-foreground">
                Ask anything about {activeRestaurant.name}’s menus
              </p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                Check available items, spot duplicates, inspect uploaded drafts,
                or propose price updates—every write waits for your Owner
                approval.
              </p>
            </div>
          ) : (
            turns.map((turn, idx) => {
              const showSteps = Boolean(expandedSteps[idx]);
              return (
                <div
                  key={idx}
                  className={`flex flex-col gap-2 ${
                    turn.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  {turn.role === "user" ? (
                    <div className="max-w-[82%] rounded-2xl rounded-br-sm bg-foreground px-4 py-2.5 text-sm text-background shadow-xs">
                      <p className="whitespace-pre-wrap">{turn.content}</p>
                    </div>
                  ) : (
                    <div className="flex w-full max-w-[90%] items-start gap-3">
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                        <Bot className="h-4 w-4" />
                      </div>
                      <div className="flex-1 space-y-2.5">
                        <div className="rounded-2xl rounded-tl-sm border border-border/80 bg-[#FAF6EF]/65 px-4 py-3.5 shadow-2xs">
                          <FormattedReply content={turn.content} />
                        </div>

                        {turn.approvalRequestId && (
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs">
                            <span className="flex items-center gap-2 font-medium text-foreground">
                              <ShieldAlert className="h-4 w-4 text-amber-700" />
                              Owner approval required before updating live menu
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              className="h-8 gap-1.5 text-xs"
                              onClick={() => {
                                setFocusApprovalId(turn.approvalRequestId ?? null);
                                setApprovalsOpen(true);
                              }}
                            >
                              Review &amp; Approve
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}

                        {turn.content.toLowerCase().includes("no available menu items") && (
                          <div className="flex flex-wrap items-center gap-2">
                            <Link href="/menu-extractions">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 bg-card text-xs"
                              >
                                Review uploaded menu
                                <ArrowRight className="h-3.5 w-3.5" />
                              </Button>
                            </Link>
                            <Link href="/menus">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 bg-card text-xs"
                              >
                                Open Menus
                              </Button>
                            </Link>
                          </div>
                        )}

                        {turn.steps && turn.steps.length > 0 && (
                          <div>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedSteps((prev) => ({
                                  ...prev,
                                  [idx]: !prev[idx],
                                }))
                              }
                              className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-secondary/60 hover:text-foreground"
                            >
                              <CheckCircle2 className="h-3 w-3 text-primary" />
                              <span>
                                Agent completed {turn.steps.length} actions
                              </span>
                              <ChevronDown
                                className={`h-3 w-3 transition-transform duration-200 ${
                                  showSteps ? "rotate-180" : ""
                                }`}
                              />
                            </button>

                            {showSteps && (
                              <div className="mt-2 space-y-1.5 rounded-xl border border-border/70 bg-background/80 p-3 text-xs">
                                {turn.steps.map((s, si) => (
                                  <div
                                    key={si}
                                    className="flex items-center gap-2 text-muted-foreground"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                                    <span className="text-foreground/85">
                                      {humanizeStepLabel(
                                        s.label ?? s.step,
                                        activeRestaurant.name,
                                      )}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}

          {isSending && (
            <div className="flex items-center gap-2.5 pl-1 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
              <span>Checking your menu &amp; preparing answer...</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
            >
              {error}
            </div>
          )}
        </CardContent>

        <div className="border-t border-border/70 bg-secondary/20 p-4">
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
              className="bg-card"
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

      <AssistantApprovalsModal
        open={approvalsOpen}
        onClose={() => setApprovalsOpen(false)}
        restaurantId={activeRestaurant.id}
        restaurantName={activeRestaurant.name}
        initialApprovalId={focusApprovalId}
      />
    </>
  );
}
