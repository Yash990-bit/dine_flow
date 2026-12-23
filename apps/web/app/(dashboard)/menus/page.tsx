"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Archive, ExternalLink, Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useActiveRestaurant } from "@/hooks/use-active-restaurant";
import { ApiClientError } from "@/lib/api/client";
import {
  archiveMenu,
  createMenu,
  listMenus,
  updateMenu,
} from "@/lib/menu/api";
import { type MenuFormInput, menuSchema } from "@/lib/menu/schemas";
import type { Menu, MenuStatus } from "@/types/restaurant";

export default function MenusPage() {
  const { activeRestaurant } = useActiveRestaurant();
  const [menus, setMenus] = useState<Menu[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<MenuStatus | "">("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const canEdit =
    activeRestaurant?.role === "OWNER" || activeRestaurant?.role === "MANAGER";

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<MenuFormInput>({
    resolver: zodResolver(menuSchema),
    defaultValues: {
      currency: activeRestaurant?.currency ?? "USD",
    },
  });

  useEffect(() => {
    if (activeRestaurant) {
      reset({ name: "", description: "", currency: activeRestaurant.currency });
    }
  }, [activeRestaurant, reset]);

  const loadMenus = useCallback(async () => {
    if (!activeRestaurant) return;
    try {
      setLoading(true);
      setError(null);
      const res = await listMenus(activeRestaurant.id, {
        search: search || undefined,
        status: statusFilter,
        page,
        pageSize: 12,
      });
      setMenus(res.items);
      setTotal(res.meta.total);
      setTotalPages(res.meta.total_pages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load menus.");
    } finally {
      setLoading(false);
    }
  }, [activeRestaurant, page, search, statusFilter]);

  useEffect(() => {
    void loadMenus();
  }, [loadMenus]);

  async function onCreateMenu(values: MenuFormInput) {
    if (!activeRestaurant) return;
    setCreateError(null);
    try {
      await createMenu(activeRestaurant.id, values);
      reset({ name: "", description: "", currency: activeRestaurant.currency });
      setShowCreate(false);
      await loadMenus();
    } catch (err) {
      setCreateError(
        err instanceof ApiClientError ? err.message : "Failed to create menu.",
      );
    }
  }

  async function handlePublishToggle(menu: Menu) {
    if (!activeRestaurant) return;
    const nextStatus: MenuStatus =
      menu.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    await updateMenu(activeRestaurant.id, menu.id, { status: nextStatus });
    await loadMenus();
  }

  async function handleArchive(menu: Menu) {
    if (!activeRestaurant) return;
    await archiveMenu(activeRestaurant.id, menu.id);
    await loadMenus();
  }

  if (!activeRestaurant) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <CardTitle>No active restaurant</CardTitle>
          <CardDescription>
            Create or select a restaurant before managing menus.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/onboarding">
            <Button>Create restaurant</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Menus</h1>
          <p className="text-sm text-muted-foreground">
            {activeRestaurant.name} &middot; {total} total{" "}
            {total === 1 ? "menu" : "menus"}
          </p>
        </div>
        {canEdit && (
          <Button size="sm" onClick={() => setShowCreate((prev) => !prev)}>
            <Plus className="h-4 w-4" />
            Create menu
          </Button>
        )}
      </div>

      {showCreate && canEdit && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">New Menu (starts in DRAFT)</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onCreateMenu)} className="space-y-4">
              {createError && (
                <div
                  role="alert"
                  className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                >
                  {createError}
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="menu_name">Menu name *</Label>
                  <Input
                    id="menu_name"
                    placeholder="Lunch Menu"
                    {...register("name")}
                  />
                  {errors.name && (
                    <p className="text-xs text-destructive">{errors.name.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="menu_currency">Currency *</Label>
                  <Input
                    id="menu_currency"
                    maxLength={3}
                    {...register("currency")}
                  />
                  {errors.currency && (
                    <p className="text-xs text-destructive">
                      {errors.currency.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="menu_desc">Description</Label>
                  <Input
                    id="menu_desc"
                    placeholder="Served 12 PM – 4 PM"
                    {...register("description")}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowCreate(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Creating..." : "Create menu"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search menus..."
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            className="pl-9"
          />
        </div>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value as MenuStatus | "");
          }}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="">All statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="PUBLISHED">Published</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-36 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : menus.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">No menus found</CardTitle>
            <CardDescription>
              Create your first menu to start adding categories and food items.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {menus.map((menu) => (
            <Card key={menu.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base">{menu.name}</CardTitle>
                  <Badge
                    variant={menu.status === "PUBLISHED" ? "default" : "outline"}
                  >
                    {menu.status}
                  </Badge>
                </div>
                <CardDescription>
                  {menu.description || "No description"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{menu.item_count} items</span>
                  <span>Currency: {menu.currency}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/menus/${menu.id}`} className="flex-1">
                    <Button variant="default" size="sm" className="w-full">
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open editor
                    </Button>
                  </Link>
                  {canEdit && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void handlePublishToggle(menu)}
                      >
                        {menu.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        title="Archive menu"
                        onClick={() => void handleArchive(menu)}
                      >
                        <Archive className="h-4 w-4" />
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </Button>
          <span className="text-xs text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
