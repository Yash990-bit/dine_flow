"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bot,
  CheckSquare,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  ScanLine,
  Settings,
  Store,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  { href: "/menus", label: "Menus", icon: UtensilsCrossed },
];

const AI_NAV = [
  { href: "/menus/import", label: "AI Import", icon: ScanLine },
  { href: "/menu-extractions", label: "Extractions", icon: FileText },
  { href: "/assistant", label: "AI Assistant", icon: Bot },
  { href: "/assistant/history", label: "Agent History", icon: History },
  { href: "/approvals", label: "Approvals", icon: CheckSquare },
  { href: "/settings", label: "Settings", icon: Settings },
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
              "flex h-9 items-center justify-between rounded-lg px-3 text-sm transition-colors",
              isCurrent
                ? "bg-secondary/90 font-medium text-foreground"
                : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground",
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

        <div className="space-y-2 px-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Active restaurant
            </span>
            <Link
              href="/onboarding"
              className="text-xs font-medium text-primary hover:underline"
              title="Add restaurant"
            >
              <Plus className="inline h-3.5 w-3.5" strokeWidth={1.5} /> New
            </Link>
          </div>
          {restaurants.length > 0 ? (
            <select
              aria-label="Active restaurant"
              value={activeRestaurant?.id ?? ""}
              onChange={(e) => selectRestaurant(e.target.value)}
              className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {restaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.currency})
                </option>
              ))}
            </select>
          ) : (
            <Link href="/onboarding">
              <Button variant="outline" size="sm" className="w-full">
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
        <div className="mb-3 px-2">
          <p className="truncate text-sm font-medium">{auth.user.full_name}</p>
          <p className="truncate text-xs text-muted-foreground">{auth.user.email}</p>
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
        </div>
      </div>
    </div>
  );
}
