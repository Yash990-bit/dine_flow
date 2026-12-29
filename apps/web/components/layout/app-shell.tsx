"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bot,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  ScanLine,
  Store,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CustomSelect,
  type CustomSelectOption,
} from "@/components/ui/custom-select";
import { useActiveRestaurant } from "@/hooks/use-active-restaurant";
import { logoutUser } from "@/lib/auth/api";
import { cn } from "@/lib/utils/cn";
import type { AuthMeResponse } from "@/types/auth";

interface AppShellProps {
  auth: AuthMeResponse;
  children: React.ReactNode;
}

const WORKSPACE_NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/restaurants", label: "Restaurants", icon: Store },
];

const AI_NAV = [
  { href: "/menus/import", label: "AI Import", icon: ScanLine },
  { href: "/menu-extractions", label: "Extractions", icon: FileText },
  { href: "/assistant", label: "AI Assistant", icon: Bot },
];

export function AppShell({ auth, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { restaurants, activeRestaurant, selectRestaurant } =
    useActiveRestaurant();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    try {
      setIsLoggingOut(true);
      await logoutUser();
      router.replace("/login");
    } finally {
      setIsLoggingOut(false);
    }
  }

  const renderNavGroup = (
    title: string,
    items: typeof WORKSPACE_NAV,
  ) => (
    <div className="space-y-1">
      <p className="px-3 pb-1 text-xs font-medium text-muted-foreground">
        {title}
      </p>
      {items.map((item) => {
        const Icon = item.icon;
        const isCurrent =
          pathname === item.href ||
          (item.href !== "/dashboard" && pathname.startsWith(item.href));
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            className={cn(
              "flex h-9 items-center justify-between rounded-lg px-3 text-sm transition-all duration-150",
              isCurrent
                ? "bg-[#FAF6EF] font-medium text-foreground shadow-2xs"
                : "text-muted-foreground hover:translate-x-0.5 hover:bg-secondary/50 hover:text-foreground",
            )}
          >
            <span className="flex items-center gap-2.5">
              <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              {item.label}
            </span>
            {isCurrent && (
              <span
                className="h-1.5 w-1.5 rounded-full bg-primary"
                aria-hidden="true"
              />
            )}
          </Link>
        );
      })}
    </div>
  );

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-card p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-mark.png"
              alt=""
              className="h-6 w-auto object-contain"
            />
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/wordmark.png"
                alt="DineFlow AI"
                className="h-3.5 w-auto object-contain"
              />
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Restaurant OS
              </p>
            </div>
          </Link>
          <button
            type="button"
            className="rounded-lg p-1 text-muted-foreground hover:bg-accent md:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="space-y-2 rounded-xl border border-border/70 bg-[#FAF6EF]/60 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Active restaurant
            </span>
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-1 rounded-md border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
              title="Add new restaurant"
            >
              <Plus className="h-3 w-3" strokeWidth={2} />
              New
            </Link>
          </div>
          {restaurants.length > 0 ? (
            <CustomSelect
              id="sidebar-active-restaurant"
              value={activeRestaurant?.id ?? ""}
              options={restaurants.map(
                (r): CustomSelectOption => ({
                  value: r.id,
                  label: r.name,
                  hint: r.currency,
                }),
              )}
              onChange={(val) => selectRestaurant(val)}
            />
          ) : (
            <Link href="/onboarding">
              <Button variant="outline" size="sm" className="w-full bg-card">
                Create first restaurant
              </Button>
            </Link>
          )}
        </div>

        <nav className="space-y-6" aria-label="Primary navigation">
          {renderNavGroup("Workspace", WORKSPACE_NAV)}
          {renderNavGroup("AI & operations", AI_NAV)}
        </nav>
      </div>

      <div className="border-t pt-4">
        <div className="mb-3 flex items-center gap-2.5 px-1.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 font-serif text-sm font-semibold text-primary">
            {(auth.user.full_name || "U").slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{auth.user.full_name}</p>
            <p className="truncate text-xs text-muted-foreground">{auth.user.email}</p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-start"
          onClick={handleLogout}
          disabled={isLoggingOut}
        >
          <LogOut className="h-4 w-4" />
          {isLoggingOut ? "Signing out..." : "Sign out"}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-muted/30">
      <div className="flex min-h-screen">
        <aside className="hidden w-64 shrink-0 border-r bg-background md:block">
          {sidebarContent}
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden">
            <div
              className="fixed inset-0 bg-black/40"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="relative z-10 w-64 border-r bg-background">
              {sidebarContent}
            </aside>
          </div>
        )}

        <div className="flex flex-1 flex-col">
          <header className="flex h-14 items-center justify-between border-b bg-card px-4 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent md:hidden"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" strokeWidth={1.5} />
              </button>
              <span className="flex items-center gap-2 text-sm font-medium">
                {activeRestaurant && (
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                )}
                {activeRestaurant ? activeRestaurant.name : "No restaurant selected"}
              </span>
            </div>
            <div className="flex items-center gap-3">
              {activeRestaurant?.role && (
                <Badge variant="outline" className="font-normal">
                  {activeRestaurant.role}
                </Badge>
              )}
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                {restaurants.length}{" "}
                {restaurants.length === 1 ? "restaurant" : "restaurants"}
              </span>
            </div>
          </header>

          <main className="flex-1 p-4 lg:p-8">{children}</main>

          <footer className="border-t border-border/70 bg-card/75 px-4 py-4 lg:px-8">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
              <div className="flex items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo-mark.png"
                  alt=""
                  className="h-4 w-auto object-contain"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/wordmark.png"
                  alt="DineFlow AI"
                  className="h-3 w-auto object-contain"
                />
                <span className="hidden sm:inline">&middot; Restaurant OS</span>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <Link href="/dashboard" className="hover:text-foreground">
                  Overview
                </Link>
                <Link href="/analytics" className="hover:text-foreground">
                  Analytics
                </Link>
                <Link href="/menus/import" className="hover:text-foreground">
                  AI Import
                </Link>
                <Link href="/assistant" className="hover:text-foreground">
                  AI Assistant
                </Link>
              </div>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
