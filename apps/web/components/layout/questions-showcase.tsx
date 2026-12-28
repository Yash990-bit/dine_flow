"use client";

import { useEffect, useState } from "react";
import { Check, FileText, Sparkles, ShieldCheck, ArrowUpRight } from "lucide-react";

const GRID_COLS_BY_ACTIVE = [
  "lg:grid-cols-[2.3fr_1fr_1fr_1fr]",
  "lg:grid-cols-[1fr_2.3fr_1fr_1fr]",
  "lg:grid-cols-[1fr_1fr_2.3fr_1fr]",
  "lg:grid-cols-[1fr_1fr_1fr_2.3fr]",
];

interface QuestionCardMeta {
  id: string;
  shortTitle: string;
  prompt: string;
  sources: string[];
}

const QUESTION_CARDS: QuestionCardMeta[] = [
  {
    id: "missing",
    shortTitle: "Missing prices?",
    prompt: "Check if any dishes in the dinner PDF are missing prices or labels.",
    sources: ["dinner pdf", "draft ledger"],
  },
  {
    id: "pending",
    shortTitle: "Pending sign-off?",
    prompt: "Did the weekend price update go live or is it waiting for sign-off?",
    sources: ["draft diff", "approvals"],
  },
  {
    id: "compare",
    shortTitle: "Price diffs?",
    prompt: "Compare extracted cafe menu prices against our current live catalog.",
    sources: ["cafe pdf", "live menu"],
  },
  {
    id: "summary",
    shortTitle: "Ready to sign off?",
    prompt: "Summarize all flagged mismatches and missing prices before sign-off.",
    sources: ["all menu files", "sign-off"],
  },
];

export function QuestionsShowcase() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % QUESTION_CARDS.length);
    }, 3800);
    return () => clearInterval(timer);
  }, [paused]);

  return (
    <section
      className="py-16 sm:py-20"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-xl">
          <h2 className="font-serif text-3xl tracking-tight text-foreground sm:text-4xl">
            Questions you can ask
          </h2>
          <p className="mt-1 font-serif text-2xl italic text-muted-foreground sm:text-3xl">
            once every menu file is in one place.
          </p>
        </div>

        {/* Fixed-height CSS Grid row on lg+ for silky expansion with zero layout shift */}
        <div
          className={`mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:h-[336px] lg:transition-[grid-template-columns] lg:duration-500 lg:ease-[cubic-bezier(0.22,1,0.36,1)] ${
            GRID_COLS_BY_ACTIVE[activeIndex] ?? GRID_COLS_BY_ACTIVE[0]
          }`}
        >
          {QUESTION_CARDS.map((card, idx) => {
            const isActive = idx === activeIndex;
            const Icon =
              idx === 0
                ? FileText
                : idx === 1
                  ? Sparkles
                  : idx === 2
                    ? ArrowUpRight
                    : ShieldCheck;

            return (
              <div
                key={card.id}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => setActiveIndex(idx)}
                className={`relative flex min-w-0 cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border p-6 transition-[background-color,border-color,box-shadow] duration-400 ease-out lg:h-full ${
                  isActive
                    ? "border-border bg-card shadow-[0_12px_32px_rgba(31,27,22,0.06)]"
                    : "border-border/70 bg-card/65 hover:bg-card/90"
                }`}
              >
                {/* Top Visual Stage (Unique per card, matches video choreography) */}
                <div className="relative h-[168px] w-full overflow-hidden">
                  {/* Collapsed Icon */}
                  <div
                    className={`absolute inset-0 flex items-center transition-all duration-300 ease-out ${
                      isActive
                        ? "pointer-events-none -translate-y-2 opacity-0"
                        : "translate-y-0 opacity-100 delay-100"
                    }`}
                  >
                    <Icon className="h-5 w-5 text-primary/80" strokeWidth={1.6} />
                  </div>

                  {/* Card 0 Visual: [kept] amber doc + 3 tilted stacked reason slips */}
                  {idx === 0 && (
                    <div
                      className={`absolute inset-0 flex items-center justify-center gap-6 transition-all duration-400 ease-out ${
                        isActive
                          ? "translate-y-0 opacity-100 delay-75"
                          : "pointer-events-none translate-y-3 opacity-0"
                      }`}
                    >
                      <div className="flex flex-col items-center">
                        <div
                          className={`flex h-16 w-12 items-center justify-center rounded-md border border-amber-500/60 bg-amber-100/80 shadow-xs transition-all duration-400 ease-out ${
                            isActive ? "scale-100 opacity-100 delay-100" : "scale-75 opacity-0"
                          }`}
                        >
                          <div className="space-y-1.5">
                            <span className="block h-0.5 w-6 rounded bg-amber-800/40" />
                            <span className="block h-0.5 w-5 rounded bg-amber-800/40" />
                            <span className="block h-0.5 w-6 rounded bg-amber-800/40" />
                          </div>
                        </div>
                        <span className="mt-1.5 font-mono text-[10px] text-muted-foreground">
                          [kept]
                        </span>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        {[
                          { label: "missing price", rot: "-rotate-2", delay: "140ms" },
                          { label: "no dietary label", rot: "rotate-1", delay: "250ms" },
                          { label: "duplicate item", rot: "-rotate-1", delay: "360ms" },
                        ].map((slip) => (
                          <div
                            key={slip.label}
                            style={{ transitionDelay: isActive ? slip.delay : "0ms" }}
                            className={`rounded-md border border-border bg-background px-4 py-1.5 text-center font-mono text-[11px] text-foreground shadow-xs transition-all duration-350 ease-out ${slip.rot} ${
                              isActive
                                ? "translate-x-0 scale-100 opacity-100"
                                : "translate-x-4 scale-90 opacity-0"
                            }`}
                          >
                            {slip.label}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Card 1 Visual: 2-row draft vs live timeline (matches f_2.jpg & v_3.jpg) */}
                  {idx === 1 && (
                    <div
                      className={`absolute inset-0 flex flex-col justify-center gap-2.5 transition-all duration-400 ease-out ${
                        isActive
                          ? "translate-y-0 opacity-100 delay-75"
                          : "pointer-events-none translate-y-3 opacity-0"
                      }`}
                    >
                      <div className="flex items-center justify-between rounded-xl border border-border/80 bg-background/85 px-4 py-3 shadow-xs">
                        <span className="font-mono text-[11px] text-muted-foreground">
                          <strong className="font-semibold text-foreground">Draft</strong>{" "}
                          6:49
                        </span>
                        <div className="flex items-center gap-2">
                          {[0, 1, 2].map((docIdx) => (
                            <span
                              key={docIdx}
                              style={{
                                transitionDelay: isActive ? `${140 + docIdx * 90}ms` : "0ms",
                              }}
                              className={`flex h-9 w-7 items-center justify-center rounded border border-amber-500/60 bg-amber-100/80 transition-all duration-300 ${
                                isActive ? "scale-100 opacity-100" : "scale-75 opacity-0"
                              }`}
                            >
                              <span className="h-3 w-3.5 border-y border-amber-800/35" />
                            </span>
                          ))}
                        </div>
                      </div>

                      <div
                        style={{ transitionDelay: isActive ? "320ms" : "0ms" }}
                        className={`flex items-center justify-between rounded-xl border border-border/50 bg-background/50 px-4 py-3 transition-all duration-300 ${
                          isActive ? "translate-y-0 opacity-80" : "translate-y-2 opacity-0"
                        }`}
                      >
                        <span className="font-mono text-[11px] text-muted-foreground">
                          Live menu
                        </span>
                        <span className="font-serif text-xs italic text-muted-foreground">
                          Waiting for owner sign-off.
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Card 2 Visual: Staggered before/after price diff lines */}
                  {idx === 2 && (
                    <div
                      className={`absolute inset-0 flex flex-col justify-center rounded-xl border border-border/80 bg-background/90 p-4 font-mono text-[11px] shadow-xs transition-all duration-400 ease-out ${
                        isActive
                          ? "translate-y-0 opacity-100 delay-75"
                          : "pointer-events-none translate-y-3 opacity-0"
                      }`}
                    >
                      <div className="space-y-2.5">
                        {[
                          { dish: "Cold Coffee", oldP: "140", newP: "160 INR", delay: "130ms" },
                          { dish: "Butter Croissant", oldP: "120", newP: "120 INR", delay: "220ms" },
                          { dish: "Iced Latte", oldP: "170", newP: "190 INR", delay: "310ms" },
                        ].map((row) => (
                          <div
                            key={row.dish}
                            style={{ transitionDelay: isActive ? row.delay : "0ms" }}
                            className={`flex items-center justify-between border-b border-border/50 pb-1.5 last:border-b-0 last:pb-0 transition-all duration-300 ${
                              isActive
                                ? "translate-y-0 opacity-100"
                                : "translate-y-2 opacity-0"
                            }`}
                          >
                            <span className="text-foreground">{row.dish}</span>
                            <span>
                              {row.oldP !== row.newP.split(" ")[0] ? (
                                <>
                                  <span className="text-muted-foreground line-through">
                                    {row.oldP}
                                  </span>{" "}
                                  <span className="font-semibold text-primary">
                                    → {row.newP}
                                  </span>
                                </>
                              ) : (
                                <span className="text-muted-foreground">{row.newP}</span>
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Card 3 Visual: Floating summary card with Strong match pill (matches f_1.jpg & f_5.jpg) */}
                  {idx === 3 && (
                    <div
                      className={`absolute inset-0 flex items-center justify-center transition-all duration-400 ease-out ${
                        isActive
                          ? "translate-y-0 opacity-100 delay-75"
                          : "pointer-events-none translate-y-3 opacity-0"
                      }`}
                    >
                      <div
                        className={`w-full rounded-xl border border-border/80 bg-background/95 p-4 shadow-sm transition-all duration-400 ease-out ${
                          isActive ? "scale-100 opacity-100 delay-75" : "scale-95 opacity-0"
                        }`}
                      >
                        <div className="flex items-center justify-between pb-2.5">
                          <span className="text-xs font-semibold text-foreground">
                            Dinner Menu Draft
                          </span>
                          <span className="rounded-full bg-[#1f1b16] px-2.5 py-0.5 text-[10px] font-medium text-background">
                            Ready to review
                          </span>
                        </div>
                        <div className="space-y-1.5 text-xs">
                          {[
                            { ok: true, text: "16 dishes verified cleanly", delay: "140ms" },
                            { ok: true, text: "Categories & INR matched", delay: "230ms" },
                            { ok: false, text: "2 items missing price", note: "[held back]", delay: "320ms" },
                          ].map((line) => (
                            <div
                              key={line.text}
                              style={{ transitionDelay: isActive ? line.delay : "0ms" }}
                              className={`flex items-center gap-2 transition-all duration-300 ${
                                isActive
                                  ? "translate-y-0 opacity-100"
                                  : "translate-y-2 opacity-0"
                              }`}
                            >
                              {line.ok ? (
                                <Check className="h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={2} />
                              ) : (
                                <span className="w-3.5 shrink-0 text-center font-mono text-[10px] text-muted-foreground">
                                  ✕
                                </span>
                              )}
                              <span className={line.ok ? "text-foreground/90" : "text-muted-foreground"}>
                                {line.text}{" "}
                                {line.note && (
                                  <span className="font-mono text-[11px] text-primary">
                                    {line.note}
                                  </span>
                                )}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Bottom Text: Collapsed shows short title; Expanded shows crisp question + tags */}
                <div className="relative h-[96px] w-full overflow-hidden">
                  <div
                    className={`absolute inset-0 flex items-end transition-all duration-300 ease-out ${
                      isActive
                        ? "pointer-events-none translate-y-2 opacity-0"
                        : "translate-y-0 opacity-100 delay-100"
                    }`}
                  >
                    <h3 className="font-serif text-lg font-medium leading-snug text-foreground">
                      {card.shortTitle}
                    </h3>
                  </div>

                  <div
                    className={`absolute inset-0 flex w-full flex-col justify-end transition-all duration-400 ease-out ${
                      isActive
                        ? "translate-y-0 opacity-100 delay-100"
                        : "pointer-events-none translate-y-2 opacity-0"
                    }`}
                  >
                    <p className="text-sm font-medium leading-snug text-foreground">
                      &ldquo;{card.prompt}&rdquo;
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {card.sources.map((src) => (
                        <span
                          key={src}
                          className="rounded-md border border-border/80 bg-secondary/60 px-2 py-0.5 font-mono text-[10px] text-muted-foreground"
                        >
                          {src}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
