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

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/restaurants", label: "Restaurants", icon: Store },
  { href: "/menus", label: "Menus", icon: UtensilsCrossed },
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

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-secondary/45 p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold tracking-tight">DineFlow AI</p>
              <p className="text-xs text-muted-foreground">Restaurant OS</p>
            </div>
          </Link>
          <button
            type="button"
            className="rounded-md p-1 text-muted-foreground hover:bg-accent md:hidden"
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
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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

        <nav className="space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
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
                  "flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  isCurrent
                    ? "border border-border/80 bg-background text-foreground shadow-sm"
                    : "border border-transparent text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  {item.label}
                </span>
                {isCurrent && (
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                )}
              </Link>
            );
          })}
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
          <header className="flex h-14 items-center justify-between border-b bg-background px-4 lg:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                className="rounded-md p-1.5 text-muted-foreground hover:bg-accent md:hidden"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <span className="text-sm font-medium">
                {activeRestaurant ? activeRestaurant.name : "No restaurant selected"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {activeRestaurant?.role && (
                <Badge variant="outline">{activeRestaurant.role}</Badge>
              )}
              <Badge variant="secondary">
                {restaurants.length}{" "}
                {restaurants.length === 1 ? "Restaurant" : "Restaurants"}
              </Badge>
            </div>
          </header>

          <main className="flex-1 p-4 lg:p-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
