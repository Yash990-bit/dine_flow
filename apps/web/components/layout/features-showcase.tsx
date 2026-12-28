import Link from "next/link";
import {
  ArrowUpRight,
  Bot,
  Check,
  CheckCircle2,
  Database,
  FileText,
  ScanLine,
  Send,
  Store,
  UtensilsCrossed,
} from "lucide-react";

export function FeaturesShowcase() {
  return (
    <section id="capabilities" className="py-12 sm:py-16">
      <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6">
        {/* Part 1: 3-Card Bento (Image 2 Reference) */}
        <div>
          <div className="mx-auto mb-10 max-w-xl text-center">
            <p className="text-xs font-medium text-primary">Features</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Built for how restaurant teams actually update menus
            </h2>
          </div>

          <div className="relative pt-6">
            {/* Visible sweeping arc + warm wash behind the 3-Card Bento */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-10 left-1/2 h-72 w-[112%] -translate-x-1/2 overflow-hidden"
            >
              <svg
                viewBox="0 0 1200 280"
                className="h-full w-full text-foreground/25"
                preserveAspectRatio="none"
              >
                <defs>
                  <radialGradient id="arcWarmGlow" cx="50%" cy="15%" r="60%">
                    <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.14" />
                    <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <rect width="1200" height="280" fill="url(#arcWarmGlow)" />
                <path
                  d="M 20 14 Q 600 260 1180 14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.25"
                  strokeLinecap="round"
                />
                {[0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map((t) => {
                  const x = (1 - t) * (1 - t) * 20 + 2 * (1 - t) * t * 600 + t * t * 1180;
                  const y = (1 - t) * (1 - t) * 14 + 2 * (1 - t) * t * 260 + t * t * 14;
                  return (
                    <line
                      key={t}
                      x1={x}
                      y1={y - 7}
                      x2={x}
                      y2={y - 1}
                      stroke="currentColor"
                      strokeWidth="1.5"
                      opacity="0.7"
                    />
                  );
                })}
                <circle cx="20" cy="14" r="4" fill="#1f1b16" />
                <circle cx="1180" cy="14" r="4.5" fill="#1f1b16" />
              </svg>
            </div>

            <div className="relative z-10 grid gap-5 md:grid-cols-2">
              {/* Top-Left: Light Review Card */}
              <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-secondary/45 p-6 sm:p-7">
                <div className="flex items-start justify-between gap-4">
                  <h3 className="max-w-xs text-lg font-semibold leading-snug tracking-tight text-foreground">
                    <span className="text-foreground">Review</span> cleanly flags
                    price edits before they go live
                  </h3>
                  <Link
                    href="/approvals"
                    aria-label="Open approvals"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <ArrowUpRight className="h-4 w-4" strokeWidth={1.6} />
                  </Link>
                </div>

                <div className="mt-6 rounded-xl border border-border bg-card p-4 shadow-[0_10px_28px_rgba(31,27,22,0.07)]">
                  <div className="flex items-center justify-between border-b border-border/80 pb-2.5">
                    <div className="flex items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/logo-mark.png"
                        alt=""
                        className="h-4 w-auto object-contain"
                      />
                      <span className="text-xs font-semibold text-foreground">
                        DineFlow Suggestions
                      </span>
                    </div>
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-medium text-primary">
                      Pending diff
                    </span>
                  </div>

                  <div className="mt-3 space-y-2 text-xs">
                    <p className="font-medium text-muted-foreground">
                      Mains · Butter Chicken
                    </p>
                    <p className="rounded-lg bg-secondary/60 px-3 py-2 leading-relaxed text-foreground">
                      Update price from{" "}
                      <span className="line-through opacity-60">310.00 INR</span>{" "}
                      to{" "}
                      <span className="rounded bg-primary/15 px-1 font-mono font-medium text-primary">
                        340.00 INR
                      </span>{" "}
                      after seasonal ingredient review.
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-end gap-2">
                    <span className="rounded-lg px-2.5 py-1 text-xs text-muted-foreground">
                      Dismiss
                    </span>
                    <span className="rounded-lg bg-foreground px-3 py-1 text-xs font-medium text-background">
                      Approve Update
                    </span>
                  </div>
                </div>
              </div>

              {/* Top-Right: Dark Espresso Assistant Card */}
              <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-foreground/15 bg-foreground p-6 text-background sm:p-7">
                <div className="flex items-start justify-between gap-4">
                  <h3 className="max-w-xs text-lg font-semibold leading-snug tracking-tight">
                    Assistant{" "}
                    <span className="text-background/70">
                      runs multi-step menu checks
                    </span>
                  </h3>
                  <Link
                    href="/assistant"
                    aria-label="Open AI assistant"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-background/20 bg-background/10 text-background/80 transition-colors hover:bg-background/20"
                  >
                    <ArrowUpRight className="h-4 w-4" strokeWidth={1.6} />
                  </Link>
                </div>

                <div className="mt-6 rounded-xl bg-card p-4 text-foreground shadow-[0_12px_30px_rgba(0,0,0,0.22)]">
                  <div className="flex items-center gap-2 border-b border-border/80 pb-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/logo-mark.png"
                      alt=""
                      className="h-4 w-auto object-contain"
                    />
                    <span className="text-xs font-semibold">Operations</span>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                    Checked all 18 dishes in your uploaded draft against existing
                    categories.
                  </p>

                  <ul className="mt-3 space-y-1.5 text-xs">
                    <li className="flex items-center gap-2 text-foreground">
                      <CheckCircle2
                        className="h-3.5 w-3.5 text-primary"
                        strokeWidth={2}
                      />
                      <span>Verified 4 categories &amp; currency</span>
                    </li>
                    <li className="flex items-center gap-2 text-foreground">
                      <CheckCircle2
                        className="h-3.5 w-3.5 text-primary"
                        strokeWidth={2}
                      />
                      <span>Flagged 2 items missing prices</span>
                    </li>
                    <li className="flex items-center gap-2 text-foreground">
                      <CheckCircle2
                        className="h-3.5 w-3.5 text-primary"
                        strokeWidth={2}
                      />
                      <span>0 duplicate dishes found</span>
                    </li>
                  </ul>

                  <div className="mt-4 flex items-center justify-between rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground">
                    <span>Raise burger prices by 10%</span>
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Send className="h-3 w-3" strokeWidth={2} />
                    </span>
                  </div>
                </div>
              </div>

              {/* Bottom Wide Dark Connected Architecture Card */}
              <div className="overflow-hidden rounded-2xl border border-foreground/15 bg-[#191612] p-6 text-background md:col-span-2 sm:p-8">
                <div className="flex items-start justify-between gap-4">
                  <h3 className="max-w-md text-lg font-semibold leading-snug tracking-tight sm:text-xl">
                    Connected menu pipeline{" "}
                    <span className="text-background/65">
                      powers uploads to live dishes end to end
                    </span>
                  </h3>
                  <Link
                    href="/menus/import"
                    aria-label="Open menu import"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-background/20 bg-background/10 text-background/80 transition-colors hover:bg-background/20"
                  >
                    <ArrowUpRight className="h-4 w-4" strokeWidth={1.6} />
                  </Link>
                </div>

                <div className="relative mt-6 grid items-center gap-6 md:min-h-[210px] md:grid-cols-12">
                  {/* Converging connection lines + continuous staggered data flow: 5 icon nodes -> Center Hub -> Live Output */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 960 210"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 hidden h-full w-full md:block"
                  >
                    <defs>
                      <filter id="pipeline-dot-glow" x="-80%" y="-80%" width="260%" height="260%">
                        <feGaussianBlur stdDeviation="2.5" result="blur" />
                        <feMerge>
                          <feMergeNode in="blur" />
                          <feMergeNode in="SourceGraphic" />
                        </feMerge>
                      </filter>
                      <path id="pipe-in-0" d="M 76 34 L 450 105" />
                      <path id="pipe-in-1" d="M 215 48 L 450 105" />
                      <path id="pipe-in-2" d="M 138 105 L 450 105" />
                      <path id="pipe-in-3" d="M 68 168 L 450 105" />
                      <path id="pipe-in-4" d="M 220 172 L 450 105" />
                      <path id="pipe-out" d="M 450 105 L 640 105" />
                    </defs>

                    <use href="#pipe-in-0" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" strokeDasharray="3 4" className="animate-pipeline-dash" />
                    <use href="#pipe-in-1" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" strokeDasharray="3 4" className="animate-pipeline-dash" />
                    <use href="#pipe-in-2" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" strokeDasharray="3 4" className="animate-pipeline-dash" />
                    <use href="#pipe-in-3" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" strokeDasharray="3 4" className="animate-pipeline-dash" />
                    <use href="#pipe-in-4" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" strokeDasharray="3 4" className="animate-pipeline-dash" />
                    <use href="#pipe-out" fill="none" stroke="hsl(var(--primary))" strokeWidth="1.75" strokeDasharray="3 4" strokeOpacity="0.9" className="animate-pipeline-dash" />

                    {/* Sequentially flowing packets from each left source to Center Hub */}
                    {[0, 1, 2, 3, 4].map((idx) => (
                      <g key={idx}>
                        <circle
                          r="4"
                          fill="#FAF9F6"
                          filter="url(#pipeline-dot-glow)"
                          opacity="0"
                        >
                          <animateMotion
                            dur="15s"
                            begin={`${idx * 3}s`}
                            repeatCount="indefinite"
                            keyPoints="0;1;1;1"
                            keyTimes="0;0.18;0.19;1"
                            calcMode="linear"
                          >
                            <mpath href={`#pipe-in-${idx}`} />
                          </animateMotion>
                          <animate
                            attributeName="opacity"
                            dur="15s"
                            begin={`${idx * 3}s`}
                            repeatCount="indefinite"
                            values="0;1;1;0;0"
                            keyTimes="0;0.02;0.17;0.19;1"
                          />
                        </circle>

                        {/* Triggered outgoing packet from Center Hub -> Published Card as soon as input touches Hub */}
                        <circle
                          r="4.5"
                          fill="hsl(var(--primary))"
                          filter="url(#pipeline-dot-glow)"
                          opacity="0"
                        >
                          <animateMotion
                            dur="15s"
                            begin={`${idx * 3 + 2.65}s`}
                            repeatCount="indefinite"
                            keyPoints="0;1;1;1"
                            keyTimes="0;0.14;0.15;1"
                            calcMode="linear"
                          >
                            <mpath href="#pipe-out" />
                          </animateMotion>
                          <animate
                            attributeName="opacity"
                            dur="15s"
                            begin={`${idx * 3 + 2.65}s`}
                            repeatCount="indefinite"
                            values="0;1;1;0;0"
                            keyTimes="0;0.02;0.13;0.15;1"
                          />
                        </circle>
                      </g>
                    ))}
                  </svg>

                  {/* Left staggered icon-only source tiles */}
                  <div className="relative z-10 flex flex-wrap items-center justify-center gap-3 md:col-span-4 md:block md:h-[210px]">
                    <div
                      title="Menu Photo & PDF"
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-background/15 bg-[#231f1b] text-background/90 shadow-md md:absolute md:left-4 md:top-2"
                    >
                      <ScanLine className="h-5 w-5 text-primary" strokeWidth={1.6} />
                    </div>
                    <div
                      title="Vision AI"
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-background/15 bg-[#231f1b] text-background/90 shadow-md md:absolute md:left-36 md:top-6"
                    >
                      <Bot className="h-5 w-5 text-background/85" strokeWidth={1.6} />
                    </div>
                    <div
                      title="Live Menu Catalog"
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-background/15 bg-[#231f1b] text-background/90 shadow-md md:absolute md:left-20 md:top-20"
                    >
                      <Database className="h-5 w-5 text-background/85" strokeWidth={1.6} />
                    </div>
                    <div
                      title="Private Storage"
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-background/15 bg-[#231f1b] text-background/90 shadow-md md:absolute md:bottom-3 md:left-2"
                    >
                      <FileText className="h-5 w-5 text-background/85" strokeWidth={1.6} />
                    </div>
                    <div
                      title="Menu Catalog"
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-background/15 bg-[#231f1b] text-background/90 shadow-md md:absolute md:bottom-2 md:left-36"
                    >
                      <UtensilsCrossed className="h-5 w-5 text-primary" strokeWidth={1.6} />
                    </div>
                  </div>

                  {/* Center Hub */}
                  <div className="relative z-10 flex items-center justify-center md:col-span-3">
                    <div className="animate-pipeline-hub flex h-20 w-20 items-center justify-center rounded-2xl border border-background/15 bg-[#231f1b] p-3.5 shadow-[0_14px_36px_rgba(0,0,0,0.5)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/logo.png"
                        alt="DineFlow AI"
                        className="h-12 w-12 rounded-xl object-contain"
                      />
                    </div>
                  </div>

                  {/* Right Live Document Card with floating Published pill */}
                  <div className="relative z-10 pt-2 md:col-span-5">
                    <div className="animate-pipeline-target relative mx-auto max-w-[300px] rounded-xl border border-primary/55 bg-[#1f1c18] p-4 shadow-[0_14px_34px_rgba(0,0,0,0.4)] md:ml-auto md:mr-0">
                      <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-0.5 font-mono text-[10px] font-medium text-primary-foreground shadow-sm">
                        Published
                      </span>
                      <div className="border-b border-background/10 pb-2.5 pt-1">
                        <p className="text-xs font-semibold text-background/95">
                          Dinner Menu
                        </p>
                        <p className="mt-0.5 text-[11px] text-background/55">
                          Bistro Kitchen · Approved &amp; synced
                        </p>
                      </div>
                      <div className="mt-2.5 space-y-2 font-mono text-xs text-background/80">
                        <div className="flex items-center justify-between">
                          <span>Paneer Tikka</span>
                          <span className="text-background/60">250.00 INR</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Dal Makhani</span>
                          <span className="text-background/60">320.00 INR</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Garlic Naan</span>
                          <span className="text-background/60">75.00 INR</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

            {/* Part 2: 2x2 Architectural Grid with inverted arc peeking below */}
            <div className="relative pb-16">
              <div className="relative z-10 overflow-hidden rounded-2xl border border-border bg-card/60 shadow-[0_1px_3px_rgba(31,27,22,0.04)] backdrop-blur-[2px]">
                <div className="grid divide-y divide-border md:grid-cols-2 md:divide-x md:divide-y-0">
                  {/* Cell 1: Multi-restaurant */}
                  <div className="border-b border-border p-6 sm:p-8">
                    <div className="rounded-xl border border-border/80 bg-background/70 p-4">
                      <div className="flex items-center gap-1.5 border-b border-border/70 pb-2.5">
                        <span className="h-2 w-2 rounded-full bg-border" />
                        <span className="h-2 w-2 rounded-full bg-border" />
                        <span className="h-2 w-2 rounded-full bg-border" />
                      </div>
                      <div className="mt-3 grid grid-cols-12 gap-3 text-xs">
                        <div className="col-span-5 space-y-1.5 border-r border-border/70 pr-2">
                          <div className="flex items-center gap-1.5 rounded-md bg-card px-2 py-1 font-medium text-foreground shadow-sm">
                            <Store className="h-3.5 w-3.5 text-primary" />
                            <span>Bistro Kitchen</span>
                          </div>
                          <div className="px-2 py-1 text-muted-foreground">Menus</div>
                          <div className="px-2 py-1 text-muted-foreground">
                            Extractions
                          </div>
                        </div>
                        <div className="col-span-7 space-y-2 pl-1">
                          <p className="font-medium text-foreground">
                            Check duplicate items
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            Scoped to Bistro Kitchen · 18 dishes scanned
                          </p>
                        </div>
                      </div>
                    </div>
                    <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
                      <strong className="font-semibold text-foreground">
                        Multi-restaurant.
                      </strong>{" "}
                      Manage menus, staff permissions, and AI drafts across every
                      location from one workspace.
                    </p>
                  </div>

                  {/* Cell 2: Workflows */}
                  <div className="border-b border-border p-6 sm:p-8">
                    <div className="flex flex-col items-center justify-center rounded-xl border border-border/80 bg-background/70 px-4 py-5 text-xs">
                      <span className="rounded-lg border border-border bg-card px-3 py-1.5 font-medium text-foreground shadow-sm">
                        Menu photo uploaded
                      </span>
                      <div className="h-4 w-px bg-border" />
                      <span className="rounded-lg border border-border bg-card px-3 py-1.5 font-medium text-foreground shadow-sm">
                        Structured extract
                      </span>
                      <span className="my-1.5 font-mono text-[10px] text-primary">
                        ● Owner approval
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-muted-foreground">
                          <UtensilsCrossed className="h-3.5 w-3.5" />
                          Draft menu
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-muted-foreground">
                          <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                          Live menu
                        </span>
                      </div>
                    </div>
                    <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
                      <strong className="font-semibold text-foreground">
                        Workflows.
                      </strong>{" "}
                      Every upload and AI edit follows a clear, inspectable path
                      before touching live dishes.
                    </p>
                  </div>

                  {/* Cell 3: Background Jobs */}
                  <div className="border-b border-border p-6 md:border-b-0 sm:p-8">
                    <div className="flex min-h-[148px] items-center justify-center rounded-xl border border-border/80 bg-background/70 p-4">
                      <div className="flex w-full max-w-xs items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 shadow-[0_6px_18px_rgba(31,27,22,0.06)]">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-foreground p-1.5">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src="/logo.png"
                              alt=""
                              className="h-full w-full object-contain"
                            />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-foreground">
                              DineFlow AI
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              18 dishes extracted &amp; ready
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          now
                        </span>
                      </div>
                    </div>
                    <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
                      <strong className="font-semibold text-foreground">
                        Background extraction.
                      </strong>{" "}
                      Upload multi-page PDFs or photos and let DineFlow AI parse
                      every page automatically while you keep working.
                    </p>
                  </div>

                  {/* Cell 4: Checks and review (Dark Espresso inner card) */}
                  <div className="p-6 sm:p-8">
                    <div className="rounded-xl border border-foreground/15 bg-foreground p-4 text-background shadow-[0_8px_24px_rgba(31,27,22,0.14)]">
                      <div className="space-y-1.5 text-xs text-background/80">
                        <div className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 text-primary" strokeWidth={2} />
                          <span>Image signatures &amp; file size verified</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 text-primary" strokeWidth={2} />
                          <span>Missing prices flagged for review</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check className="h-3.5 w-3.5 text-primary" strokeWidth={2} />
                          <span>Exact before/after diff prepared</span>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-between rounded-lg border border-background/15 bg-background/10 px-3 py-2">
                        <span className="flex items-center gap-1.5 text-xs text-background">
                          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                          Ready to commit
                        </span>
                        <span className="rounded-md bg-primary px-2.5 py-1 font-mono text-[11px] font-medium text-primary-foreground">
                          Approve ⌘↵
                        </span>
                      </div>
                    </div>
                    <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
                      <strong className="font-semibold text-foreground">
                        Checks and review.
                      </strong>{" "}
                      DineFlow only updates your live restaurant catalog when every
                      validation check and approval passes.
                    </p>
                  </div>
                </div>
              </div>

              {/* Inverted upward arc clearly visible below & around the bottom of the 2x2 grid */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-2 left-1/2 h-44 w-[112%] -translate-x-1/2 overflow-hidden"
              >
                <svg
                  viewBox="0 0 1200 180"
                  className="h-full w-full text-foreground/30"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <radialGradient id="arcWarmGlowBottom" cx="50%" cy="75%" r="60%">
                      <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.14" />
                      <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <rect width="1200" height="180" fill="url(#arcWarmGlowBottom)" />
                  <path
                    d="M 20 160 Q 600 20 1180 160"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.25"
                    strokeLinecap="round"
                  />
                  {[0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map((t) => {
                    const x = (1 - t) * (1 - t) * 20 + 2 * (1 - t) * t * 600 + t * t * 1180;
                    const y = (1 - t) * (1 - t) * 160 + 2 * (1 - t) * t * 20 + t * t * 160;
                    return (
                      <line
                        key={t}
                        x1={x}
                        y1={y + 1}
                        x2={x}
                        y2={y + 7}
                        stroke="currentColor"
                        strokeWidth="1.5"
                        opacity="0.7"
                      />
                    );
                  })}
                  <circle cx="20" cy="160" r="4" fill="#1f1b16" />
                  <circle cx="1180" cy="160" r="4.5" fill="#1f1b16" />
                </svg>
              </div>
            </div>
          </div>
        </section>
        );
}
