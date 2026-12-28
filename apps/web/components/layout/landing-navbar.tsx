"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Bot,
  CheckSquare,
  FileText,
  ScanLine,
  Search,
  UtensilsCrossed,
} from "lucide-react";

const QUICK_ROUTES = [
  {
    href: "/menus/import",
    label: "AI Menu Import",
    hint: "Upload menu photo or PDF",
    icon: ScanLine,
  },
  {
    href: "/menu-extractions",
    label: "Extraction Review",
    hint: "Inspect AI drafts & commit",
    icon: FileText,
  },
  {
    href: "/assistant",
    label: "AI Operations Assistant",
    hint: "Ask AI to audit & update menus",
    icon: Bot,
  },
  {
    href: "/approvals",
    label: "Human Approvals",
    hint: "Review & approve AI writes",
    icon: CheckSquare,
  },
  {
    href: "/menus",
    label: "Menus & Pricing",
    hint: "Categories, dishes & variants",
    icon: UtensilsCrossed,
  },
  {
    href: "/analytics",
    label: "Analytics",
    hint: "Live menu & category insights",
    icon: BarChart3,
  },
];

export function LandingNavbar() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return QUICK_ROUTES;
    return QUICK_ROUTES.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.hint.toLowerCase().includes(q),
    );
  }, [query]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
        inputRef.current?.focus();
      } else if (e.key === "Escape") {
        setOpen(false);
        inputRef.current?.blur();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const smoothScrollTo = (
    e: React.MouseEvent<HTMLAnchorElement>,
    sectionId: string,
  ) => {
    const target = document.getElementById(sectionId);
    if (!target) return;
    e.preventDefault();

    const prefersReduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const headerOffset = 68;
    const targetY =
      target.getBoundingClientRect().top + window.scrollY - headerOffset;

    if (prefersReduced) {
      window.scrollTo(0, targetY);
      return;
    }

    const startY = window.scrollY;
    const distance = targetY - startY;
    const duration = Math.min(1000, Math.max(550, Math.abs(distance) * 0.45));
    const startTime = performance.now();

    const easeInOutCubic = (t: number) =>
      t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      window.scrollTo(0, startY + distance * easeInOutCubic(progress));
      if (progress < 1) {
        requestAnimationFrame(step);
      }
    };

    requestAnimationFrame(step);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-card/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Left: Brand + Nav links */}
        <div className="flex items-center gap-6">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-mark.png"
              alt=""
              className="h-6 w-auto object-contain"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/wordmark.png"
              alt="DineFlow AI"
              className="h-3.5 w-auto object-contain"
            />
          </Link>

          <nav
            className="hidden items-center gap-5 md:flex"
            aria-label="Landing navigation"
          >
            <a
              href="#capabilities"
              onClick={(e) => smoothScrollTo(e, "capabilities")}
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Capabilities
            </a>
            <a
              href="#ai-workflow"
              onClick={(e) => smoothScrollTo(e, "ai-workflow")}
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              AI Workflow
            </a>
          </nav>
        </div>

        {/* Center: Search / Quick-Jump Pill */}
        <div
          ref={containerRef}
          className="relative hidden max-w-md flex-1 lg:block"
        >
          <div className="flex h-10 items-center gap-2.5 rounded-full border border-border/90 bg-secondary/60 px-3.5 transition-colors focus-within:border-ring focus-within:bg-background">
            <Search
              className="h-4 w-4 shrink-0 text-muted-foreground"
              strokeWidth={1.5}
            />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onFocus={() => setOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && filtered[0]) {
                  setOpen(false);
                  window.location.assign(filtered[0].href);
                }
              }}
              placeholder="Search “menu import”, “approvals”, “analytics”"
              aria-label="Quick search workspace"
              className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            <kbd className="shrink-0 rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
              ⌘K
            </kbd>
          </div>

          {open && (
            <div className="absolute left-0 right-0 top-12 overflow-hidden rounded-xl border border-border bg-card p-1.5 shadow-lg">
              {filtered.length > 0 ? (
                filtered.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className="flex items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors hover:bg-secondary/70"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className="h-4 w-4 text-muted-foreground"
                          strokeWidth={1.5}
                        />
                        <span className="font-medium text-foreground">
                          {item.label}
                        </span>
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {item.hint}
                      </span>
                    </Link>
                  );
                })
              ) : (
                <p className="px-3 py-2.5 text-xs text-muted-foreground">
                  No matching workspace route
                </p>
              )}
            </div>
          )}
        </div>

        {/* Right: Workspace + Auth Actions */}
        <div className="flex shrink-0 items-center gap-2.5">
          <Link
            href="/dashboard"
            className="hidden px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline-block"
          >
            Workspace
          </Link>
          <Link
            href="/login"
            className="inline-flex h-9 items-center justify-center rounded-lg border border-border bg-background px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary/70"
          >
            Log in
          </Link>
          <Link href="/register" className="group relative inline-block">
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-lg border border-foreground bg-primary opacity-0 transition-[transform,opacity] duration-200 ease-out group-hover:translate-x-1 group-hover:translate-y-1 group-hover:opacity-100 group-active:translate-x-0 group-active:translate-y-0"
            />
            <span className="relative inline-flex h-9 items-center justify-center rounded-lg border border-foreground bg-foreground px-4 text-sm font-medium text-background transition-transform duration-200 ease-out group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 group-active:translate-x-0 group-active:translate-y-0">
              Get started
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}
