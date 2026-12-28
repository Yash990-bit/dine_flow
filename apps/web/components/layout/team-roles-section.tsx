"use client";

import { useEffect, useState } from "react";
import { Check, Lock, Upload, ClipboardCheck, ShieldCheck } from "lucide-react";

interface TeamRole {
  id: string;
  name: string;
  badge: string;
  summary: string;
  permissions: { allowed: boolean; label: string }[];
  auditExample: string;
  auditStatus: string;
  statusTone: "amber" | "terracotta" | "emerald";
}

const TEAM_ROLES: TeamRole[] = [
  {
    id: "staff",
    name: "Menu Staff",
    badge: "Draft-only workspace",
    summary:
      "Upload menu photos or PDFs, verify extracted dish names, and prepare clean drafts without touching live menus.",
    permissions: [
      { allowed: true, label: "Upload JPEG, PNG, WebP, AVIF, or multi-page PDFs" },
      { allowed: true, label: "Edit extracted dish names, categories, and prices in draft" },
      { allowed: false, label: "Publish changes to live restaurant menu directly" },
    ],
    auditExample: "Uploaded Dinner_Menu.pdf (18 dishes) → Saved to draft",
    auditStatus: "Draft staged",
    statusTone: "amber",
  },
  {
    id: "manager",
    name: "Store Manager",
    badge: "Review & staging",
    summary:
      "Resolve flagged missing prices, run duplicate checks, and stage AI-proposed price updates for owner sign-off.",
    permissions: [
      { allowed: true, label: "Resolve missing prices, dietary labels, and duplicates" },
      { allowed: true, label: "Stage AI-proposed bulk price diffs for review" },
      { allowed: false, label: "Override owner sign-off gate on live catalog writes" },
    ],
    auditExample: "Staged 10% weekend mains update → Queued for owner",
    auditStatus: "Awaiting sign-off",
    statusTone: "terracotta",
  },
  {
    id: "owner",
    name: "Restaurant Owner",
    badge: "Full approval authority",
    summary:
      "Inspect exact before-and-after diffs, approve live menu writes, and manage access across every restaurant location.",
    permissions: [
      { allowed: true, label: "Approve or dismiss every AI-proposed menu & price diff" },
      { allowed: true, label: "Publish verified drafts to live restaurant catalogs" },
      { allowed: true, label: "Manage staff roles across multiple restaurant locations" },
    ],
    auditExample: "Approved 3 price diffs on Bistro Kitchen → Live synced",
    auditStatus: "Published live",
    statusTone: "emerald",
  },
];

export function TeamRolesSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % TEAM_ROLES.length);
    }, 4200);
    return () => clearInterval(timer);
  }, [paused]);

  const activeRole: TeamRole = TEAM_ROLES[activeIndex] ?? TEAM_ROLES[0]!;

  return (
    <section
      className="relative overflow-hidden py-16 sm:py-20"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Role-Specific Smoothly Cross-Fading Restaurant Backgrounds */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {/* Role 0 (Menu Staff): Warm Amber Menu-Folio Wash + Fine Menu Grid */}
        <div
          className={`absolute inset-0 transition-all duration-700 ease-out ${
            activeIndex === 0 ? "scale-100 opacity-100" : "scale-95 opacity-0"
          }`}
        >
          <div
            className="absolute right-[10%] top-1/2 h-[460px] w-[460px] -translate-y-1/2 rounded-full blur-3xl"
            style={{
              background:
                "radial-gradient(circle, rgba(217, 119, 6, 0.09) 0%, transparent 70%)",
            }}
          />
          <svg
            viewBox="0 0 600 600"
            className="absolute -right-16 top-1/2 h-[480px] w-[480px] -translate-y-1/2 text-amber-800/[0.06]"
            fill="none"
          >
            <rect x="140" y="90" width="320" height="420" rx="24" stroke="currentColor" strokeWidth="1.25" strokeDasharray="4 6" />
            <rect x="168" y="118" width="264" height="364" rx="16" stroke="currentColor" strokeWidth="1" />
            <line x1="210" y1="200" x2="390" y2="200" stroke="currentColor" strokeWidth="1" strokeDasharray="3 5" />
            <line x1="210" y1="260" x2="370" y2="260" stroke="currentColor" strokeWidth="1" strokeDasharray="3 5" />
            <line x1="210" y1="320" x2="380" y2="320" stroke="currentColor" strokeWidth="1" strokeDasharray="3 5" />
          </svg>
        </div>

        {/* Role 1 (Store Manager): Warm Terracotta Wash + Concentric Plate Rings */}
        <div
          className={`absolute inset-0 transition-all duration-700 ease-out ${
            activeIndex === 1 ? "scale-100 opacity-100" : "scale-95 opacity-0"
          }`}
        >
          <div
            className="absolute right-[8%] top-1/2 h-[460px] w-[460px] -translate-y-1/2 rounded-full blur-3xl"
            style={{
              background:
                "radial-gradient(circle, hsl(var(--primary) / 0.1) 0%, transparent 70%)",
            }}
          />
          <svg
            viewBox="0 0 600 600"
            className="absolute -right-24 top-1/2 h-[520px] w-[520px] -translate-y-1/2 text-primary/[0.07]"
            fill="none"
          >
            <circle cx="300" cy="300" r="240" stroke="currentColor" strokeWidth="1.25" strokeDasharray="4 6" />
            <circle cx="300" cy="300" r="185" stroke="currentColor" strokeWidth="1" />
            <circle cx="300" cy="300" r="120" stroke="currentColor" strokeWidth="0.75" strokeDasharray="2 4" />
          </svg>
        </div>

        {/* Role 2 (Restaurant Owner): Warm Sage-Gold Wash + Bistro Arch */}
        <div
          className={`absolute inset-0 transition-all duration-700 ease-out ${
            activeIndex === 2 ? "scale-100 opacity-100" : "scale-95 opacity-0"
          }`}
        >
          <div
            className="absolute right-[10%] top-1/2 h-[460px] w-[460px] -translate-y-1/2 rounded-full blur-3xl"
            style={{
              background:
                "radial-gradient(circle, rgba(21, 128, 61, 0.08) 0%, transparent 70%)",
            }}
          />
          <svg
            viewBox="0 0 600 600"
            className="absolute -right-16 top-1/2 h-[500px] w-[500px] -translate-y-1/2 text-emerald-900/[0.055]"
            fill="none"
          >
            <path d="M 130 480 L 130 250 A 170 170 0 0 1 470 250 L 470 480" stroke="currentColor" strokeWidth="1.25" />
            <path d="M 170 480 L 170 255 A 130 130 0 0 1 430 255 L 430 480" stroke="currentColor" strokeWidth="1" strokeDasharray="4 6" />
            <circle cx="300" cy="250" r="55" stroke="currentColor" strokeWidth="1" />
          </svg>
        </div>
      </div>

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-xl">
          <p className="text-xs font-medium text-primary">Team roles</p>
          <h2 className="mt-2 font-serif text-3xl tracking-tight text-foreground sm:text-4xl">
            Built for every role
          </h2>
          <p className="mt-1 font-serif text-2xl italic text-muted-foreground sm:text-3xl">
            on your restaurant team.
          </p>
        </div>

        <div className="mt-10 grid items-stretch gap-6 lg:grid-cols-12">
          {/* Left: 3 Smooth Interactive Role Tabs */}
          <div className="flex flex-col justify-between gap-3 lg:col-span-5">
            {TEAM_ROLES.map((role, idx) => {
              const isActive = idx === activeIndex;
              const Icon =
                idx === 0
                  ? Upload
                  : idx === 1
                    ? ClipboardCheck
                    : ShieldCheck;

              return (
                <button
                  key={role.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => setActiveIndex(idx)}
                  className={`group relative flex w-full items-start gap-4 overflow-hidden rounded-2xl border p-5 text-left transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isActive
                      ? "border-border bg-card shadow-[0_12px_30px_rgba(31,27,22,0.06)]"
                      : "border-border/70 bg-card/55 hover:bg-card/85"
                  }`}
                >
                  {/* Smooth left terracotta indicator */}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-y-4 left-0 w-[3px] rounded-r-full bg-primary transition-all duration-400 ease-out ${
                      isActive ? "scale-y-100 opacity-100" : "scale-y-0 opacity-0"
                    }`}
                  />

                  <span
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-all duration-300 ${
                      isActive
                        ? "scale-105 border-primary/30 bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground group-hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-4 w-4" strokeWidth={1.75} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-serif text-lg font-medium text-foreground">
                        {role.name}
                      </h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] transition-colors duration-300 ${
                          isActive
                            ? "bg-[#1f1b16] text-background"
                            : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        {role.badge}
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {role.summary}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Fixed-height Role Permissions & Restaurant Cloche Watermark */}
          <div className="lg:col-span-7">
            <div className="relative flex h-full min-h-[348px] flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card/95 p-6 shadow-[0_12px_34px_rgba(31,27,22,0.06)] backdrop-blur-[2px] sm:p-8">
              {/* Role-Specific Cross-Fading Watermarks inside the card */}
              <div aria-hidden="true" className="pointer-events-none absolute -right-4 top-6 h-44 w-44">
                {/* Staff: Open Menu Card & Fork/Knife */}
                <svg
                  viewBox="0 0 180 180"
                  className={`absolute inset-0 h-full w-full text-amber-800/[0.07] transition-all duration-700 ease-out ${
                    activeIndex === 0 ? "scale-100 opacity-100" : "scale-90 opacity-0"
                  }`}
                  fill="none"
                >
                  <rect x="34" y="26" width="112" height="128" rx="14" stroke="currentColor" strokeWidth="2.5" />
                  <line x1="56" y1="56" x2="124" y2="56" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                  <line x1="56" y1="82" x2="112" y2="82" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                  <line x1="56" y1="108" x2="120" y2="108" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                </svg>

                {/* Manager: Kitchen Service Bell */}
                <svg
                  viewBox="0 0 180 180"
                  className={`absolute inset-0 h-full w-full text-primary/[0.075] transition-all duration-700 ease-out ${
                    activeIndex === 1 ? "scale-100 opacity-100" : "scale-90 opacity-0"
                  }`}
                  fill="none"
                >
                  <path d="M 36 120 A 54 54 0 0 1 144 120 Z" stroke="currentColor" strokeWidth="2.5" />
                  <line x1="90" y1="54" x2="90" y2="66" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                  <line x1="78" y1="54" x2="102" y2="54" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                  <rect x="26" y="128" width="128" height="10" rx="5" stroke="currentColor" strokeWidth="2.5" />
                </svg>

                {/* Owner: Covered Dining Cloche */}
                <svg
                  viewBox="0 0 180 180"
                  className={`absolute inset-0 h-full w-full text-emerald-900/[0.07] transition-all duration-700 ease-out ${
                    activeIndex === 2 ? "scale-100 opacity-100" : "scale-90 opacity-0"
                  }`}
                  fill="none"
                >
                  <path d="M 30 120 A 60 60 0 0 1 150 120 Z" stroke="currentColor" strokeWidth="2.5" />
                  <circle cx="90" cy="52" r="6" stroke="currentColor" strokeWidth="2.5" />
                  <line x1="20" y1="128" x2="160" y2="128" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                  <path d="M 74 38 Q 70 28 76 20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  <path d="M 106 38 Q 110 28 104 20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </div>

              {/* Smooth cross-fade permission panels */}
              <div className="relative min-h-[228px]">
                {TEAM_ROLES.map((role, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <div
                      key={role.id}
                      className={`transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isActive
                          ? "relative translate-y-0 opacity-100"
                          : "pointer-events-none absolute inset-0 translate-y-2 opacity-0"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-4">
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                            Role permissions
                          </p>
                          <h3 className="mt-1 font-serif text-2xl font-medium text-foreground">
                            {role.name}
                          </h3>
                        </div>
                        <span className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-mono text-[11px] font-medium text-primary">
                          {role.badge}
                        </span>
                      </div>

                      <div className="mt-5 space-y-2.5">
                        {role.permissions.map((perm, pIdx) => (
                          <div
                            key={perm.label}
                            style={{
                              transitionDelay: isActive ? `${80 + pIdx * 65}ms` : "0ms",
                            }}
                            className={`flex items-center gap-3 rounded-xl border border-border/70 bg-background/75 px-4 py-3 text-sm transition-all duration-350 ease-out ${
                              isActive
                                ? "translate-x-0 opacity-100"
                                : "translate-x-2 opacity-0"
                            }`}
                          >
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                                perm.allowed
                                  ? "bg-primary/12 text-primary"
                                  : "bg-secondary text-muted-foreground"
                              }`}
                            >
                              {perm.allowed ? (
                                <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                              ) : (
                                <Lock className="h-3 w-3" strokeWidth={2} />
                              )}
                            </span>
                            <span
                              className={
                                perm.allowed ? "text-foreground" : "text-muted-foreground"
                              }
                            >
                              {perm.label}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom Attributed Audit Preview */}
              <div className="relative mt-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-foreground/15 bg-[#191612] px-4 py-3 text-xs text-background">
                <span className="font-mono text-[11px] text-background/85 transition-opacity duration-300">
                  {activeRole.auditExample}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-2.5 py-0.5 font-mono text-[10px] font-medium text-primary-foreground">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      activeRole.statusTone === "emerald"
                        ? "bg-emerald-300"
                        : activeRole.statusTone === "amber"
                          ? "bg-amber-200"
                          : "bg-primary-foreground"
                    }`}
                  />
                  {activeRole.auditStatus}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
