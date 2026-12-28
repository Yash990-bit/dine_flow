"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  FileText,
  AlertCircle,
  Sparkles,
  ShieldCheck,
  UtensilsCrossed,
  ArrowUp,
} from "lucide-react";

interface StoryStep {
  id: string;
  verb: string;
  title: string;
  subtitle: string;
  statusLabel: string;
}

const FIRST_STEP: StoryStep = {
  id: "reads",
  verb: "Reads.",
  title: "Your menu.\nDigitized cleanly.",
  subtitle: "Start with a photo or multi-page PDF and a quick instruction.",
  statusLabel: "online",
};

const STORY_STEPS: StoryStep[] = [
  FIRST_STEP,
  {
    id: "structures",
    verb: "Structures.",
    title: "Every dish,\nin its place.",
    subtitle: "Guided by your categories, currencies, and dietary tags.",
    statusLabel: "reading menu items",
  },
  {
    id: "checks",
    verb: "Checks.",
    title: "Gaps caught\nbefore guests see them.",
    subtitle: "DineFlow sets aside items missing prices or needing review.",
    statusLabel: "setting aside what needs review",
  },
  {
    id: "proposes",
    verb: "Proposes.",
    title: "Every edit\nshown as a diff.",
    subtitle: "Ask for bulk price or item updates—preview every line first.",
    statusLabel: "staging price diff",
  },
  {
    id: "approves",
    verb: "Approves.",
    title: "Live only when\nyou sign off.",
    subtitle: "Nothing touches your restaurant catalog without owner approval.",
    statusLabel: "ready for sign-off",
  },
];

const DISH_ROWS = [
  { name: "Paneer Tikka", meta: "Starters · 250.00 INR" },
  { name: "Tandoori Roti", meta: "Breads · 45.00 INR" },
  { name: "Butter Chicken", meta: "Mains · 340.00 INR" },
  { name: "Dal Makhani", meta: "Mains · 320.00 INR" },
  { name: "Garlic Naan", meta: "Breads · 75.00 INR" },
  { name: "Palak Paneer", meta: "Mains · 285.00 INR" },
  { name: "Gulab Jamun", meta: "Desserts · 120.00 INR" },
];

// Circle geometry for the left rotating semicircle wheel
const WHEEL_RADIUS = 520;
const WHEEL_CENTER_X = -350; // Visible right edge peaks at +170px from left edge
const STEP_ANGLE_DEG = 16;

export function StorytellingSection() {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    let rafId = 0;

    const updateFromScroll = () => {
      const el = scrollContainerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const totalScrollable = el.offsetHeight - window.innerHeight;
      if (totalScrollable <= 0) return;

      const raw = -rect.top / totalScrollable;
      const clamped = Math.max(0, Math.min(1, raw));
      setScrollProgress(clamped);
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateFromScroll);
    };

    updateFromScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // Continuous step value in [0, 4]
  const continuousStep = scrollProgress * (STORY_STEPS.length - 1);
  const activeIndex = Math.round(continuousStep);
  const active: StoryStep = STORY_STEPS[activeIndex] ?? FIRST_STEP;

  // Progress within Screen 1->2 (for scan line & dish counter)
  const scanPhase = Math.max(0, Math.min(1, (continuousStep - 0.55) / 0.9));
  const parsedCount = Math.round(scanPhase * 18);
  const activeScanRow = Math.min(
    DISH_ROWS.length - 1,
    Math.floor(scanPhase * DISH_ROWS.length)
  );

  // Smooth list glide for Screen 2 (Checks)
  const checkPhase = Math.max(0, Math.min(1, (continuousStep - 1.55) / 0.9));

  // Per-step local progress [0..1] for continuous inner animations on EVERY step
  const step0Phase = Math.max(0, Math.min(1, continuousStep / 0.7));
  const step3Phase = Math.max(0, Math.min(1, (continuousStep - 2.55) / 0.9));
  const step4Phase = Math.max(0, Math.min(1, (continuousStep - 3.45) / 0.55));

  // Arrow clarity: 1 when a step is centered, retracts/fades to 0 mid-transition
  const arrowClarity = Math.max(
    0,
    Math.min(1, 1 - Math.abs(continuousStep - activeIndex) * 2.3)
  );
  const arrowDashOffset = (1 - arrowClarity) * 95;

  const scrollToStep = (index: number) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const totalScrollable = el.offsetHeight - window.innerHeight;
    if (totalScrollable <= 0) return;
    const targetProgress = index / (STORY_STEPS.length - 1);
    const targetY = el.offsetTop + targetProgress * totalScrollable;
    window.scrollTo({ top: targetY, behavior: "smooth" });
  };

  const screenStyle = (stepIndex: number) => {
    const dist = stepIndex - continuousStep;
    const opacity = Math.max(0, 1 - Math.abs(dist) * 1.45);
    const translateY = dist * 26;
    return {
      opacity,
      transform: `translate3d(0, ${translateY}px, 0)`,
      pointerEvents: opacity > 0.4 ? ("auto" as const) : ("none" as const),
    };
  };

  return (
    <section aria-label="How DineFlow works" className="relative">
      {/* Tall scroll-driven stage on desktop */}
      <div ref={scrollContainerRef} className="relative lg:h-[360vh]">
        <div className="py-12 lg:sticky lg:top-0 lg:flex lg:min-h-screen lg:items-center lg:overflow-hidden lg:py-0">
          {/* True circular dotted arc pinned to the left edge, matching WHEEL_RADIUS & WHEEL_CENTER_X */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 hidden lg:block"
          >
            <div
              style={{
                width: `${WHEEL_RADIUS * 2}px`,
                height: `${WHEEL_RADIUS * 2}px`,
                left: `${WHEEL_CENTER_X}px`,
                top: "50%",
                transform: "translateY(-50%)",
              }}
              className="absolute rounded-full border border-dashed border-foreground/20"
            />
          </div>

          {/* Rotating Wheel Labels on Desktop (positioned directly on the circle) */}
          <div className="pointer-events-none absolute inset-y-0 left-0 hidden lg:block">
            {STORY_STEPS.map((step, index) => {
              const angleDeg = (index - continuousStep) * STEP_ANGLE_DEG;
              const rad = (angleDeg * Math.PI) / 180;
              const x = WHEEL_CENTER_X + WHEEL_RADIUS * Math.cos(rad);
              const yOffset = WHEEL_RADIUS * Math.sin(rad);
              const proximity = Math.max(0, 1 - Math.abs(index - continuousStep));
              const isHighlighted = proximity > 0.55;

              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => scrollToStep(index)}
                  style={{
                    left: `${x - 4}px`,
                    top: `calc(50% + ${yOffset}px)`,
                    transform: `translateY(-50%) rotate(${angleDeg}deg)`,
                    transformOrigin: "4px center",
                    opacity: Math.max(0.28, 0.38 + proximity * 0.62),
                  }}
                  className="pointer-events-auto absolute z-20 flex items-center gap-4 text-left will-change-transform"
                >
                  <span
                    className={`h-2 w-2 shrink-0 rounded-[2px] transition-colors duration-200 ${
                      isHighlighted
                        ? "bg-primary shadow-[0_0_0_5px_hsl(var(--primary)/0.16)]"
                        : "bg-foreground/30"
                    }`}
                  />
                  <span
                    className={`font-serif text-[28px] tracking-tight transition-colors duration-200 ${
                      isHighlighted
                        ? "font-semibold text-foreground"
                        : "text-muted-foreground"
                    }`}
                  >
                    {step.verb}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative mx-auto w-full max-w-6xl px-4 sm:px-6">
            {/* Mobile step pills (shown below lg) */}
            <div className="mb-8 flex flex-wrap items-center justify-center gap-2 lg:hidden">
              {STORY_STEPS.map((step, index) => (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => scrollToStep(index)}
                  className={`rounded-full px-3 py-1 font-serif text-sm transition-colors ${
                    index === activeIndex
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-card text-muted-foreground"
                  }`}
                >
                  {step.verb}
                </button>
              ))}
            </div>

            <div className="grid items-center gap-10 lg:grid-cols-12">
              {/* Left spacer for the rotating wheel on desktop */}
              <div className="hidden lg:col-span-4 lg:block" />

              {/* Center Tall Phone Mockup */}
              <div className="flex justify-center lg:col-span-4">
                <div className="relative w-full max-w-[342px] rounded-[46px] border-[7px] border-[#1f1b16] bg-[#FAF9F6] p-3.5 shadow-[0_28px_70px_rgba(31,27,22,0.18)]">
                  {/* Status Bar + Dynamic Island */}
                  <div className="mb-3 flex items-center justify-between px-3 pt-1">
                    <span className="font-mono text-[11px] font-medium text-foreground/80">
                      3:40
                    </span>
                    <div className="h-[22px] w-24 rounded-full bg-[#1f1b16]" />
                    <div className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-foreground/75" />
                      <span className="h-2.5 w-4 rounded-[3px] bg-foreground/75" />
                    </div>
                  </div>

                  {/* App Header */}
                  <div className="flex items-center justify-between border-b border-border/70 px-1 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card shadow-xs">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/logo-mark.png"
                          alt="DineFlow AI"
                          className="h-4.5 w-auto object-contain"
                        />
                        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#FAF9F6] bg-emerald-500" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold leading-none text-foreground">
                          DineFlow
                        </p>
                        <p className="mt-1 text-[10px] text-muted-foreground">
                          {active.statusLabel}
                        </p>
                      </div>
                    </div>

                    {/* Live counter during Structures step, restaurant pill otherwise */}
                    {activeIndex === 1 ? (
                      <div className="text-right">
                        <p className="font-serif text-lg font-semibold leading-none text-foreground">
                          {parsedCount}
                        </p>
                        <p className="mt-0.5 text-[9px] text-muted-foreground">
                          parsed for you
                        </p>
                      </div>
                    ) : (
                      <span className="rounded-full bg-secondary px-2.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                        Bistro Kitchen
                      </span>
                    )}
                  </div>

                  {/* Smooth Cross-Fading & Scroll-Animated Screen Viewport */}
                  <div className="relative mt-3 h-[455px] overflow-hidden">
                    {/* Screen 0: Reads (Chat bubbles stagger in on scroll) */}
                    <div
                      style={screenStyle(0)}
                      className="absolute inset-0 flex flex-col justify-between will-change-transform"
                    >
                      <div className="space-y-3 pt-2">
                        <div className="mx-auto flex flex-col items-center pb-2">
                          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-card shadow-sm">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src="/logo-mark.png"
                              alt=""
                              className="h-7 w-auto object-contain"
                            />
                          </div>
                          <span className="mt-1.5 text-[10px] text-muted-foreground">
                            Today · Dinner Menu
                          </span>
                        </div>

                        <div
                          style={{
                            opacity: Math.min(1, 0.7 + step0Phase * 0.3),
                            transform: `translate3d(0, ${(1 - Math.min(1, step0Phase * 2)) * 8}px, 0)`,
                          }}
                          className="max-w-[82%] rounded-2xl rounded-tl-sm border border-border bg-card px-3.5 py-2.5 text-xs text-foreground shadow-xs transition-all duration-200"
                        >
                          Drop a photo or PDF of your menu.
                        </div>

                        <div
                          style={{
                            opacity: Math.max(0.25, Math.min(1, step0Phase * 1.8)),
                            transform: `translate3d(0, ${(1 - Math.min(1, step0Phase * 1.6)) * 14}px, 0)`,
                          }}
                          className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-[#1f1b16] px-3.5 py-2.5 text-xs text-background transition-all duration-200"
                        >
                          Uploaded Dinner_Menu_2026.pdf (2 pages). Use INR pricing.
                        </div>

                        <div
                          style={{
                            opacity: Math.max(0.15, Math.min(1, (step0Phase - 0.25) * 1.6)),
                            transform: `translate3d(0, ${(1 - Math.max(0, Math.min(1, (step0Phase - 0.25) * 1.6))) * 16}px, 0)`,
                          }}
                          className="max-w-[85%] rounded-2xl rounded-tl-sm border border-border bg-card px-3.5 py-2.5 text-xs text-foreground shadow-xs transition-all duration-200"
                        >
                          2 pages scanned, 18 dishes detected. Parsing categories now.
                        </div>
                      </div>

                      <div className="flex items-center justify-between rounded-full border border-border bg-card px-3.5 py-2 text-xs text-muted-foreground">
                        <span>Message DineFlow...</span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1f1b16] text-background">
                          <ArrowUp className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>

                    {/* Screen 1: Structures (With sweeping scan line & active row highlight) */}
                    <div
                      style={screenStyle(1)}
                      className="absolute inset-0 flex flex-col justify-between will-change-transform"
                    >
                      <div className="relative space-y-2 overflow-hidden">
                        {/* Sweeping terracotta scan beam */}
                        <div
                          aria-hidden="true"
                          style={{
                            top: `${10 + scanPhase * 78}%`,
                          }}
                          className="pointer-events-none absolute inset-x-0 z-10 h-[2px] bg-gradient-to-r from-transparent via-primary to-transparent shadow-[0_0_10px_hsl(var(--primary)/0.6)]"
                        />

                        {DISH_ROWS.map((item, idx) => {
                          const isBeingRead = idx === activeScanRow;
                          return (
                            <div
                              key={item.name}
                              className={`flex items-center justify-between rounded-xl border px-3 py-2 transition-colors duration-200 ${
                                isBeingRead
                                  ? "border-primary/45 bg-primary/[0.08] shadow-xs"
                                  : "border-border bg-card"
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-secondary text-foreground/80">
                                  <UtensilsCrossed className="h-3.5 w-3.5" />
                                </span>
                                <div>
                                  <p className="text-xs font-semibold text-foreground">
                                    {item.name}
                                  </p>
                                  <p className="text-[10px] text-muted-foreground">
                                    {item.meta}
                                  </p>
                                </div>
                              </div>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] transition-colors ${
                                  isBeingRead
                                    ? "bg-primary/15 font-medium text-primary"
                                    : "border border-border bg-background text-muted-foreground"
                                }`}
                              >
                                reading
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Screen 2: Checks (Smoothly glides rows as you scroll) */}
                    <div
                      style={screenStyle(2)}
                      className="absolute inset-0 flex flex-col justify-between will-change-transform"
                    >
                      <div
                        style={{
                          transform: `translate3d(0, ${-checkPhase * 10}px, 0)`,
                        }}
                        className="space-y-2"
                      >
                        {[
                          { name: "Chef Special Thali", meta: "Missing price · Flagged", kept: false },
                          { name: "Seasonal Salad", meta: "Missing price · Flagged", kept: false },
                          { name: "Paneer Tikka", meta: "Starters · 250.00 INR", kept: true },
                          { name: "Butter Chicken", meta: "Mains · 340.00 INR", kept: true },
                          { name: "Dal Makhani", meta: "Mains · 320.00 INR", kept: true },
                          { name: "Garlic Naan", meta: "Breads · 75.00 INR", kept: true },
                        ].map((row) => (
                          <div
                            key={row.name}
                            className={`flex items-center justify-between rounded-xl border px-3 py-2.5 ${
                              row.kept
                                ? "border-border bg-card shadow-xs"
                                : "border-border/50 bg-card/50 opacity-55"
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                                  row.kept
                                    ? "bg-[#1f1b16] text-background"
                                    : "bg-secondary text-muted-foreground"
                                }`}
                              >
                                {row.kept ? (
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                ) : (
                                  <AlertCircle className="h-3.5 w-3.5" />
                                )}
                              </span>
                              <div>
                                <p
                                  className={`text-xs font-semibold ${
                                    row.kept ? "text-foreground" : "text-muted-foreground line-through"
                                  }`}
                                >
                                  {row.name}
                                </p>
                                <p className="text-[10px] text-muted-foreground">
                                  {row.meta}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
                                row.kept
                                  ? "bg-[#1f1b16] text-background"
                                  : "border border-border bg-background text-muted-foreground"
                              }`}
                            >
                              {row.kept ? "kept" : "flagged"}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center justify-between rounded-xl border border-border/80 bg-[#F2EFE9] px-3.5 py-2.5 text-[11px]">
                        <span className="text-muted-foreground">2 set aside</span>
                        <span className="font-semibold text-foreground">16 kept</span>
                      </div>
                    </div>

                    {/* Screen 3: Proposes (Diff lines stagger-reveal on scroll) */}
                    <div
                      style={screenStyle(3)}
                      className="absolute inset-0 flex flex-col justify-between will-change-transform"
                    >
                      <div className="space-y-3 pt-1">
                        <div className="rounded-2xl bg-[#1f1b16] px-3.5 py-2.5 text-xs text-background">
                          &ldquo;Raise mains prices by 10% for weekend menu&rdquo;
                        </div>
                        <div className="rounded-2xl border border-border bg-card p-3.5 shadow-xs">
                          <div className="flex items-center justify-between">
                            <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                              <Sparkles className="h-3.5 w-3.5 text-primary" />
                              Proposed price diff
                            </span>
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[10px] text-primary">
                              staged
                            </span>
                          </div>
                          <div className="mt-3 space-y-2.5 font-mono text-[11px]">
                            {[
                              { dish: "Butter Chicken", oldP: "310", newP: "340 INR", threshold: 0.1 },
                              { dish: "Dal Makhani", oldP: "290", newP: "320 INR", threshold: 0.35 },
                              { dish: "Palak Paneer", oldP: "260", newP: "285 INR", threshold: 0.6 },
                            ].map((diff) => {
                              const visible = Math.max(0.25, Math.min(1, (step3Phase - diff.threshold) * 2.5 + 0.5));
                              return (
                                <div
                                  key={diff.dish}
                                  style={{
                                    opacity: visible,
                                    transform: `translate3d(0, ${(1 - visible) * 10}px, 0)`,
                                  }}
                                  className="flex items-center justify-between rounded-lg bg-secondary/60 px-2.5 py-2 transition-all duration-200"
                                >
                                  <span className="text-foreground">{diff.dish}</span>
                                  <span>
                                    <span className="text-muted-foreground line-through">{diff.oldP}</span>{" "}
                                    <span className="font-semibold text-primary">→ {diff.newP}</span>
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between rounded-xl border border-border/80 bg-[#F2EFE9] px-3.5 py-2.5 text-[11px]">
                        <span className="text-muted-foreground">Draft only</span>
                        <span className="font-semibold text-foreground">3 edits staged</span>
                      </div>
                    </div>

                    {/* Screen 4: Approves (Approval button & audit log glide in on scroll) */}
                    <div
                      style={screenStyle(4)}
                      className="absolute inset-0 flex flex-col justify-between will-change-transform"
                    >
                      <div className="space-y-3 pt-2">
                        <div className="rounded-2xl border border-primary/40 bg-card p-4 shadow-xs">
                          <div className="flex items-center gap-2">
                            <ShieldCheck className="h-4 w-4 text-primary" />
                            <p className="text-xs font-semibold text-foreground">
                              Owner approval gate
                            </p>
                          </div>
                          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                            16 dishes &amp; 3 price updates verified. Ready to publish to
                            Bistro Kitchen live catalog.
                          </p>
                          <div
                            style={{
                              transform: `scale(${step4Phase > 0.6 ? 0.98 : 1})`,
                            }}
                            className="mt-4 flex items-center justify-between rounded-xl bg-primary px-3.5 py-2.5 text-xs font-medium text-primary-foreground transition-transform duration-200"
                          >
                            <span>{step4Phase > 0.65 ? "Approved & Published" : "Approve & Publish"}</span>
                            <Check className="h-4 w-4" />
                          </div>
                        </div>

                        <div
                          style={{
                            opacity: Math.max(0.3, Math.min(1, step4Phase * 1.5)),
                            transform: `translate3d(0, ${(1 - Math.min(1, step4Phase * 1.4)) * 12}px, 0)`,
                          }}
                          className="rounded-2xl border border-border bg-card p-3.5 text-xs text-muted-foreground transition-all duration-200"
                        >
                          <div className="flex items-center gap-2 font-medium text-emerald-700">
                            <span className="h-2 w-2 rounded-full bg-emerald-600" />
                            <span>Audit log saved · Synced live</span>
                          </div>
                          <p className="mt-1 text-[11px]">
                            Every change is attributed to an approved owner action.
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between rounded-xl border border-border/80 bg-[#F2EFE9] px-3.5 py-2.5 text-[11px]">
                        <span className="text-muted-foreground">Bistro Kitchen</span>
                        <span className="font-semibold text-emerald-700">Live &amp; synced</span>
                      </div>
                    </div>
                  </div>

                  {/* Home indicator */}
                  <div className="mx-auto mt-3 h-1 w-28 rounded-full bg-foreground/20" />
                </div>
              </div>

              {/* Right Editorial Callout + Scroll-Drawn Curved Arrow */}
              <div className="relative flex flex-col items-center text-center lg:col-span-4 lg:items-start lg:pl-4 lg:text-left">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 80 42"
                  style={{ opacity: arrowClarity }}
                  className="mb-2 hidden h-10 w-20 text-primary/85 transition-opacity duration-150 lg:block"
                  fill="none"
                >
                  <path
                    d="M 74 34 Q 44 4 8 18"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeDasharray="95"
                    strokeDashoffset={arrowDashOffset}
                  />
                  <path
                    d="M 15 11 L 6 19 L 17 22"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ opacity: arrowClarity > 0.65 ? 1 : 0 }}
                  />
                </svg>

                <div className="relative h-32 w-full max-w-xs">
                  {STORY_STEPS.map((step, index) => {
                    const dist = index - continuousStep;
                    const opacity = Math.max(0, 1 - Math.abs(dist) * 1.55);
                    return (
                      <div
                        key={step.id}
                        style={{
                          opacity,
                          transform: `translate3d(0, ${dist * 14}px, 0)`,
                        }}
                        className="absolute inset-0 will-change-transform"
                      >
                        <h3 className="whitespace-pre-line font-serif text-2xl italic leading-snug text-primary sm:text-3xl">
                          {step.title}
                        </h3>
                        <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                          {step.subtitle}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Part B: Editorial 4-Column Storytelling Strip ("More than a menu scanner.") */}
      <div className="border-y border-border/70 bg-[#F2EFE9]/75 py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="font-serif text-2xl tracking-tight text-foreground sm:text-3xl">
            More than a menu <span className="italic">scanner.</span>
          </h2>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* Card 1 */}
            <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-6 shadow-[0_2px_10px_rgba(31,27,22,0.03)]">
              <div className="mb-6 flex items-center gap-3">
                <div className="flex flex-col items-center">
                  <div className="flex h-12 w-10 items-center justify-center rounded-md border border-amber-400/60 bg-amber-100/70">
                    <FileText className="h-4 w-4 text-amber-800" />
                  </div>
                  <span className="mt-1 font-mono text-[9px] text-muted-foreground">
                    [kept]
                  </span>
                </div>
                <div className="space-y-1.5">
                  <span className="block rounded-md border border-border bg-background px-2.5 py-1 font-mono text-[10px] text-foreground shadow-xs">
                    missing price
                  </span>
                  <span className="block rounded-md border border-border bg-background px-2.5 py-1 font-mono text-[10px] text-muted-foreground">
                    duplicate item
                  </span>
                </div>
              </div>
              <div>
                <h3 className="font-serif text-lg font-medium text-foreground">
                  Every flag has a reason.
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  See what was held back from publishing, and why.
                </p>
              </div>
            </div>

            {/* Card 2 */}
            <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card/75 p-6">
              <div className="mb-6 flex h-14 items-center">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
                  <Sparkles className="h-4 w-4" />
                </div>
              </div>
              <div>
                <h3 className="font-serif text-lg font-medium text-foreground">
                  Drafts, never surprises.
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  AI extractions land in a safe draft ledger before going live.
                </p>
              </div>
            </div>

            {/* Card 3 */}
            <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card/75 p-6">
              <div className="mb-6 flex h-14 items-center">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-foreground">
                  <FileText className="h-4 w-4" />
                </div>
              </div>
              <div>
                <h3 className="font-serif text-lg font-medium text-foreground">
                  Every edit, shown.
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  Inspect exact before-and-after diffs on every dish and price.
                </p>
              </div>
            </div>

            {/* Card 4 */}
            <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card/75 p-6">
              <div className="mb-6 flex h-14 items-center">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-foreground">
                  <ShieldCheck className="h-4 w-4" />
                </div>
              </div>
              <div>
                <h3 className="font-serif text-lg font-medium text-foreground">
                  What&apos;s missing, too.
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  Unpriced specials and incomplete categories surfaced at a glance.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
