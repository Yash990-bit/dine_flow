"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Plus,
  ScanLine,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { AuthCardWatercolor } from "@/components/auth/auth-card-watercolor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiClientError } from "@/lib/api/client";
import { createMenu, listMenus } from "@/lib/menu/api";
import type { Menu } from "@/types/restaurant";

interface ManageMenusModalProps {
  open: boolean;
  onClose: () => void;
  restaurantId: string;
  restaurantName: string;
  currency: string;
  onChanged?: () => Promise<void>;
}

export function ManageMenusModal({
  open,
  onClose,
  restaurantId,
  restaurantName,
  currency,
  onChanged,
}: ManageMenusModalProps) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [menus, setMenus] = useState<Menu[]>([]);
  const [loading, setLoading] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!restaurantId) return;
    try {
      setLoading(true);
      setError(null);
      const res = await listMenus(restaurantId, { page: 1, pageSize: 30 });
      setMenus(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load menus.");
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    if (open) {
      setMounted(true);
      setError(null);
      void load();

      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setVisible(true));
      });
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") onClose();
      };
      window.addEventListener("keydown", onKeyDown);
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
        window.removeEventListener("keydown", onKeyDown);
      };
    } else if (mounted) {
      setVisible(false);
      const timer = setTimeout(() => {
        setMounted(false);
        setShowCreate(false);
      }, 480);
      return () => clearTimeout(timer);
    }
  }, [open, mounted, load, onClose]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setError(null);
    try {
      setIsCreating(true);
      await createMenu(restaurantId, {
        name: newName.trim(),
        description: newDesc.trim(),
        currency,
      });
      setNewName("");
      setNewDesc("");
      setShowCreate(false);
      await load();
      await onChanged?.();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed to create menu.",
      );
    } finally {
      setIsCreating(false);
    }
  }

  if (!mounted) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Manage Menus"
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 transition-[opacity,background-color,backdrop-filter] duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible
          ? "bg-foreground/25 backdrop-blur-[6px] opacity-100"
          : "bg-foreground/0 backdrop-blur-0 opacity-0"
      }`}
      onClick={onClose}
    >
      <div
        className={`relative w-full max-w-2xl rounded-2xl border border-border bg-[#FFFEFC] p-6 shadow-[0_28px_70px_rgba(31,27,22,0.22)] transition-[transform,opacity] duration-[580ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform sm:p-7 ${
          visible
            ? "translate-y-0 scale-100 opacity-100"
            : "translate-y-6 scale-[0.96] opacity-0"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <AuthCardWatercolor />
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close menus"
          className="absolute right-4 top-4 z-10 inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary/80 hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3 pr-8">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
                <UtensilsCrossed className="h-3 w-3" />
                Menu catalog
              </span>
              <h2 className="mt-2 font-serif text-2xl font-medium tracking-tight text-foreground">
                Manage Menus
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {restaurantName} &middot; Create menus or open the dish editor.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="bg-card/90 text-xs"
                onClick={() => setShowCreate((prev) => !prev)}
              >
                <Plus className="h-3.5 w-3.5" />
                New menu
              </Button>
              <Link href="/menus/import">
                <Button size="sm" className="gap-1.5 text-xs">
                  <ScanLine className="h-3.5 w-3.5" />
                  AI Import
                </Button>
              </Link>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {error}
            </div>
          )}

          {showCreate && (
            <form
              onSubmit={handleCreate}
              className="rounded-xl border border-primary/25 bg-card/95 p-3.5 shadow-xs"
            >
              <div className="grid gap-2.5 sm:grid-cols-2">
                <Input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Menu name (e.g., Dinner Menu)"
                  required
                  className="h-9 bg-background text-xs"
                />
                <Input
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Description (optional)"
                  className="h-9 bg-background text-xs"
                />
              </div>
              <div className="mt-2.5 flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-8 text-xs"
                  onClick={() => setShowCreate(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  className="h-8 text-xs"
                  disabled={isCreating || !newName.trim()}
                >
                  {isCreating ? "Creating..." : "Create menu"}
                </Button>
              </div>
            </form>
          )}

          <div className="max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
            {loading ? (
              <div className="space-y-2">
                {[1, 2].map((n) => (
                  <div
                    key={n}
                    className="h-18 animate-pulse rounded-xl bg-muted/70"
                  />
                ))}
              </div>
            ) : menus.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-card/70 p-6 text-center">
                <p className="font-serif text-base font-medium text-foreground">
                  No menus yet
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Click <strong>New menu</strong> above or use{" "}
                  <strong>AI Import</strong> to extract dishes from a photo or
                  PDF.
                </p>
              </div>
            ) : (
              menus.map((menu) => (
                <div
                  key={menu.id}
                  className="group flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-card/90 p-3.5 transition-all hover:border-primary/35 hover:shadow-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-foreground">
                        {menu.name}
                      </span>
                      <Badge
                        variant={
                          menu.status === "PUBLISHED" ? "default" : "outline"
                        }
                        className="border-primary/25 bg-primary/10 text-[10px] text-primary"
                      >
                        {menu.status}
                      </Badge>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {menu.description || `${menu.currency} catalog`}
                    </p>
                  </div>

                  <Link href={`/menus/${menu.id}`}>
                    <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs">
                      Open editor
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              ))
            )}
          </div>

          <div className="flex items-center justify-between border-t border-border/70 pt-3">
            <Link
              href="/menus"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              Open full menus page
              <ArrowRight className="h-3 w-3" />
            </Link>
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
