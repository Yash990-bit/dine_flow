
interface PillItem {
  label: string;
  tone: "espresso" | "terracotta" | "white";
  rotate: string;
  offset: string;
}

const DINEFLOW_PILLS: PillItem[] = [
  { label: "Photo to Draft", tone: "white", rotate: "-rotate-2", offset: "ml-10" },
  { label: "Duplicate Check", tone: "espresso", rotate: "rotate-2", offset: "mr-8" },
  { label: "Owner Approval Gate", tone: "terracotta", rotate: "-rotate-1", offset: "ml-4" },
  { label: "Missing Prices Flagged", tone: "white", rotate: "rotate-2", offset: "mr-6" },
  { label: "Audit Trail", tone: "espresso", rotate: "-rotate-2", offset: "ml-14" },
  { label: "Side-by-Side Ledger", tone: "terracotta", rotate: "rotate-1", offset: "mr-4" },
  { label: "Multi-Store Roles", tone: "espresso", rotate: "rotate-2", offset: "mr-10" },
  { label: "Verified Updates", tone: "white", rotate: "-rotate-2", offset: "ml-2" },
  { label: "Live Analytics", tone: "espresso", rotate: "rotate-3", offset: "ml-6" },
];

const OTHER_PILLS: Array<{ label: string; muted: boolean; rotate: string; offset: string }> = [
  { label: "Manual Typing", muted: true, rotate: "-rotate-2", offset: "ml-10" },
  { label: "Unorganized PDFs", muted: false, rotate: "rotate-2", offset: "mr-8" },
  { label: "Guessed Prices", muted: true, rotate: "-rotate-1", offset: "ml-4" },
  { label: "No Approval Gate", muted: false, rotate: "rotate-2", offset: "mr-6" },
  { label: "Duplicate Items", muted: true, rotate: "-rotate-2", offset: "ml-14" },
  { label: "Shared Logins", muted: false, rotate: "rotate-1", offset: "mr-4" },
  { label: "No Change History", muted: true, rotate: "rotate-2", offset: "mr-10" },
  { label: "Error-Prone", muted: false, rotate: "-rotate-2", offset: "ml-2" },
  { label: "Slow Updates", muted: true, rotate: "rotate-3", offset: "ml-6" },
];

function dineflowPillClass(tone: PillItem["tone"]) {
  if (tone === "espresso") {
    return "bg-foreground text-background shadow-[0_6px_16px_rgba(31,27,22,0.14)]";
  }
  if (tone === "terracotta") {
    return "bg-primary text-primary-foreground shadow-[0_6px_16px_rgba(184,67,19,0.22)]";
  }
  return "bg-card text-foreground border border-border/80 shadow-[0_4px_12px_rgba(31,27,22,0.06)]";
}

export function ComparisonSection() {
  return (
    <section className="py-12 sm:py-16">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        {/* Heading */}
        <div className="mx-auto max-w-xl text-center">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Why <span className="text-primary">DineFlow AI</span> for Restaurant Operations
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
            Built around structured menu extraction, duplicate checks, and owner
            approval instead of manual typing or unguarded AI guesses.
          </p>
        </div>

        {/* Visual VS Ribbon Banner */}
        <div className="relative mx-auto mt-6 flex max-w-2xl items-center justify-center py-6">
          <svg
            aria-hidden="true"
            viewBox="0 0 800 120"
            className="pointer-events-none absolute inset-x-0 top-1/2 h-24 w-full -translate-y-1/2"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="dineflowVsWave" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0" />
                <stop offset="20%" stopColor="hsl(var(--primary))" stopOpacity="0.18" />
                <stop offset="50%" stopColor="hsl(var(--primary))" stopOpacity="0.28" />
                <stop offset="80%" stopColor="hsl(var(--primary))" stopOpacity="0.18" />
                <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M 0 82 Q 200 32 400 62 T 800 44"
              fill="none"
              stroke="url(#dineflowVsWave)"
              strokeWidth="6"
              strokeLinecap="round"
            />
          </svg>

          <div className="relative z-10 flex items-center gap-6 sm:gap-10">
            <div className="relative flex flex-col items-center">
              <svg
                aria-hidden="true"
                viewBox="0 0 48 48"
                className="pointer-events-none absolute -left-5 -top-4 h-12 w-12 text-primary/35"
              >
                {[0, 12, 24, 36].map((x) =>
                  [0, 12, 24, 36].map((y) => (
                    <circle
                      key={`${x}-${y}`}
                      cx={x + 4}
                      cy={y + 4}
                      r="1.5"
                      fill="currentColor"
                    />
                  )),
                )}
              </svg>
              <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-foreground/15 bg-foreground p-3 shadow-[0_14px_34px_rgba(31,27,22,0.16)] sm:h-24 sm:w-24">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo.png"
                  alt="DineFlow AI"
                  className="h-12 w-12 rounded-xl object-contain sm:h-14 sm:w-14"
                />
              </div>
            </div>

            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary font-mono text-xs font-semibold text-primary-foreground shadow-[0_6px_16px_rgba(184,67,19,0.28)]">
              V
            </div>

            <div className="relative flex flex-col items-center">
              <svg
                aria-hidden="true"
                viewBox="0 0 48 32"
                className="pointer-events-none absolute -bottom-1 -right-5 h-8 w-12 text-primary/40"
              >
                <path
                  d="M2 8 Q 10 2 18 8 T 34 8 T 46 8 M2 18 Q 10 12 18 18 T 34 18 T 46 18 M2 28 Q 10 22 18 28 T 34 28 T 46 28"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </svg>
              <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-border bg-white shadow-[0_14px_34px_rgba(31,27,22,0.08)] sm:h-24 sm:w-24">
                <span
                  aria-hidden="true"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-[#9ca3af] text-2xl font-semibold leading-none text-white sm:h-12 sm:w-12"
                >
                  ?
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Two Tilted-Pill Comparison Containers */}
        <div className="mx-auto mt-6 grid max-w-4xl gap-8 md:grid-cols-2">
          {/* Left: The DineFlow way */}
          <div className="flex flex-col items-center">
            <span className="mb-4 rounded-full border border-primary/20 bg-primary/10 px-4 py-1.5 text-sm font-medium text-foreground">
              The <span className="font-semibold text-primary">DineFlow</span> way
            </span>

            <div className="flex w-full flex-col items-center justify-center gap-2.5 rounded-3xl border border-primary/20 bg-primary/[0.08] px-6 py-8">
              {DINEFLOW_PILLS.map((pill) => (
                <span
                  key={pill.label}
                  className={`inline-block rounded-full px-4 py-1.5 text-xs font-medium tracking-tight sm:text-sm ${pill.rotate} ${pill.offset} ${dineflowPillClass(pill.tone)}`}
                >
                  {pill.label}
                </span>
              ))}
            </div>

            {/* Subtle hand-drawn underline accent */}
            <svg
              aria-hidden="true"
              viewBox="0 0 180 12"
              className="mt-3 h-3 w-40 text-foreground/70"
            >
              <path
                d="M4 7 Q 90 2 176 6 M24 10 Q 95 6 156 9"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>
          </div>

          {/* Right: Without DineFlow */}
          <div className="flex flex-col items-center">
            <span className="mb-4 rounded-full border border-border bg-card px-4 py-1.5 text-sm font-medium text-muted-foreground">
              Without <span className="font-semibold text-foreground">DineFlow</span>
            </span>

            <div className="flex w-full flex-col items-center justify-center gap-2.5 rounded-3xl border border-border bg-secondary/60 px-6 py-8">
              {OTHER_PILLS.map((pill) => (
                <span
                  key={pill.label}
                  className={`inline-block rounded-full px-4 py-1.5 text-xs font-medium tracking-tight sm:text-sm ${pill.rotate} ${pill.offset} ${
                    pill.muted
                      ? "bg-border/75 text-muted-foreground"
                      : "border border-border/80 bg-card/85 text-muted-foreground"
                  }`}
                >
                  {pill.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
