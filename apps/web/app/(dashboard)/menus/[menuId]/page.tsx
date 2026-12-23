"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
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
  createCategory,
  createItem,
  createVariant,
  deleteCategory,
  deleteItem,
  deleteVariant,
  getMenu,
  listCategories,
  listItems,
  reorderCategories,
  setItemAvailability,
  updateItem,
  updateMenu,
} from "@/lib/menu/api";
import { formatPrice } from "@/lib/utils/format-currency";
import type {
  DietaryLabel,
  Menu,
  MenuCategory,
  MenuItem,
  MenuStatus,
} from "@/types/restaurant";

export default function MenuEditorPage() {
  const params = useParams<{ menuId: string }>();
  const menuId = params.menuId;
  const { activeRestaurant } = useActiveRestaurant();

  const [menu, setMenu] = useState<Menu | null>(null);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("");
  const [search, setSearch] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState<string>("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Category form state
  const [newCategoryName, setNewCategoryName] = useState("");
  const [categoryError, setCategoryError] = useState<string | null>(null);

  // Item modal state (preserved on API error)
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [itemName, setItemName] = useState("");
  const [itemDesc, setItemDesc] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [itemCategoryId, setItemCategoryId] = useState("");
  const [itemDietary, setItemDietary] = useState<DietaryLabel>("unknown");
  const [itemAvailable, setItemAvailable] = useState(true);
  const [itemError, setItemError] = useState<string | null>(null);
  const [itemSubmitting, setItemSubmitting] = useState(false);

  // Variant quick-add state
  const [variantItemId, setVariantItemId] = useState<string | null>(null);
  const [variantName, setVariantName] = useState("");
  const [variantPrice, setVariantPrice] = useState("");

  const canEdit =
    activeRestaurant?.role === "OWNER" || activeRestaurant?.role === "MANAGER";

  const loadHeaderAndCategories = useCallback(async () => {
    if (!activeRestaurant) return;
    const [m, cats] = await Promise.all([
      getMenu(activeRestaurant.id, menuId),
      listCategories(activeRestaurant.id, menuId),
    ]);
    setMenu(m);
    setCategories(cats);
  }, [activeRestaurant, menuId]);

  const loadItems = useCallback(async () => {
    if (!activeRestaurant) return;
    const res = await listItems(activeRestaurant.id, menuId, {
      search: search || undefined,
      categoryId: selectedCategoryId || undefined,
      isAvailable:
        availabilityFilter === ""
          ? null
          : availabilityFilter === "true",
      page,
      pageSize: 20,
    });
    setItems(res.items);
    setTotalItems(res.meta.total);
    setTotalPages(res.meta.total_pages);
  }, [
    activeRestaurant,
    availabilityFilter,
    menuId,
    page,
    search,
    selectedCategoryId,
  ]);

  useEffect(() => {
    if (!activeRestaurant) return;
    async function init() {
      try {
        setLoading(true);
        setError(null);
        await Promise.all([loadHeaderAndCategories(), loadItems()]);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load menu editor.",
        );
      } finally {
        setLoading(false);
      }
    }
    void init();
  }, [activeRestaurant, loadHeaderAndCategories, loadItems]);

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!activeRestaurant || !newCategoryName.trim()) return;
    setCategoryError(null);
    try {
      await createCategory(
        activeRestaurant.id,
        menuId,
        { name: newCategoryName.trim(), description: "" },
        categories.length,
      );
      setNewCategoryName("");
      await loadHeaderAndCategories();
    } catch (err) {
      setCategoryError(
        err instanceof ApiClientError ? err.message : "Failed to add category.",
      );
    }
  }

  async function handleMoveCategory(index: number, direction: -1 | 1) {
    if (!activeRestaurant) return;
    const target = index + direction;
    if (target < 0 || target >= categories.length) return;
    const copy = [...categories];
    const current = copy[index];
    const swap = copy[target];
    if (!current || !swap) return;
    copy[index] = swap;
    copy[target] = current;
    const updated = await reorderCategories(
      activeRestaurant.id,
      menuId,
      copy.map((c) => c.id),
    );
    setCategories(updated);
  }

  async function handleDeleteCategory(categoryId: string) {
    if (!activeRestaurant) return;
    await deleteCategory(activeRestaurant.id, menuId, categoryId);
    if (selectedCategoryId === categoryId) setSelectedCategoryId("");
    await Promise.all([loadHeaderAndCategories(), loadItems()]);
  }

  function openCreateItemModal() {
    setEditingItem(null);
    setItemName("");
    setItemDesc("");
    setItemPrice("");
    setItemCategoryId(selectedCategoryId || categories[0]?.id || "");
    setItemDietary("unknown");
    setItemAvailable(true);
    setItemError(null);
    setItemModalOpen(true);
  }

  function openEditItemModal(item: MenuItem) {
    setEditingItem(item);
    setItemName(item.name);
    setItemDesc(item.description ?? "");
    setItemPrice(item.price);
    setItemCategoryId(item.category_id);
    setItemDietary(item.dietary_label);
    setItemAvailable(item.is_available);
    setItemError(null);
    setItemModalOpen(true);
  }

  async function handleSaveItem(e: React.FormEvent) {
    e.preventDefault();
    if (!activeRestaurant) return;
    setItemError(null);

    if (!itemCategoryId) {
      setItemError("Please create and select a category first.");
      return;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(itemPrice.trim())) {
      setItemError("Enter a valid non-negative price (e.g. 220.00).");
      return;
    }

    try {
      setItemSubmitting(true);
      const payload = {
        category_id: itemCategoryId,
        name: itemName.trim(),
        description: itemDesc.trim(),
        price: itemPrice.trim(),
        dietary_label: itemDietary,
        is_available: itemAvailable,
      };
      if (editingItem) {
        await updateItem(activeRestaurant.id, menuId, editingItem.id, payload);
      } else {
        await createItem(activeRestaurant.id, menuId, payload);
      }
      setItemModalOpen(false);
      await loadItems();
    } catch (err) {
      // Preserve form state on error!
      setItemError(
        err instanceof ApiClientError ? err.message : "Failed to save item.",
      );
    } finally {
      setItemSubmitting(false);
    }
  }

  async function handleToggleAvailability(item: MenuItem) {
    if (!activeRestaurant) return;
    await setItemAvailability(
      activeRestaurant.id,
      menuId,
      item.id,
      !item.is_available,
    );
    await loadItems();
  }

  async function handleDeleteItem(itemId: string) {
    if (!activeRestaurant) return;
    await deleteItem(activeRestaurant.id, menuId, itemId);
    await loadItems();
  }

  async function handleAddVariant(e: React.FormEvent, itemId: string) {
    e.preventDefault();
    if (!activeRestaurant || !variantName.trim() || !variantPrice.trim()) return;
    await createVariant(activeRestaurant.id, menuId, itemId, {
      name: variantName.trim(),
      price: variantPrice.trim(),
    });
    setVariantItemId(null);
    setVariantName("");
    setVariantPrice("");
    await loadItems();
  }

  async function handleDeleteVariant(itemId: string, variantId: string) {
    if (!activeRestaurant) return;
    await deleteVariant(activeRestaurant.id, menuId, itemId, variantId);
    await loadItems();
  }

  async function handleStatusChange(nextStatus: MenuStatus) {
    if (!activeRestaurant || !menu) return;
    const updated = await updateMenu(activeRestaurant.id, menu.id, {
      status: nextStatus,
    });
    setMenu(updated);
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4">
        <div className="h-10 w-64 animate-pulse rounded bg-muted" />
        <div className="h-64 animate-pulse rounded-lg bg-muted" />
      </div>
    );
  }

  if (error || !menu) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader>
          <CardTitle>Menu unavailable</CardTitle>
          <CardDescription>{error ?? "Menu not found."}</CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/menus">
            <Button variant="outline">Back to menus</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/menus"
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All menus
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">{menu.name}</h1>
            <Badge variant={menu.status === "PUBLISHED" ? "default" : "outline"}>
              {menu.status}
            </Badge>
            <Badge variant="secondary">{menu.currency}</Badge>
          </div>
        </div>

        {canEdit && (
          <div className="flex items-center gap-2">
            <select
              aria-label="Menu status"
              value={menu.status}
              onChange={(e) =>
                void handleStatusChange(e.target.value as MenuStatus)
              }
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="DRAFT">Draft</option>
              <option value="PUBLISHED">Published</option>
              <option value="ARCHIVED">Archived</option>
            </select>
            <Button
              size="sm"
              onClick={openCreateItemModal}
              disabled={categories.length === 0}
            >
              <Plus className="h-4 w-4" />
              Add item
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Categories Panel */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-base">Categories</CardTitle>
            <CardDescription>
              Organize menu sections and filter items
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {canEdit && (
              <form onSubmit={handleAddCategory} className="space-y-2">
                <div className="flex gap-2">
                  <Input
                    placeholder="New category (e.g. Starters)"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                  />
                  <Button type="submit" size="sm">
                    Add
                  </Button>
                </div>
                {categoryError && (
                  <p className="text-xs text-destructive">{categoryError}</p>
                )}
              </form>
            )}

            <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  setPage(1);
                  setSelectedCategoryId("");
                }}
                className={`w-full rounded-md px-3 py-2 text-left text-sm font-medium ${
                  selectedCategoryId === ""
                    ? "bg-primary/10 text-primary"
                    : "hover:bg-accent"
                }`}
              >
                All categories
              </button>

              {categories.map((cat, idx) => (
                <div
                  key={cat.id}
                  className={`flex items-center justify-between rounded-md px-2 py-1.5 text-sm ${
                    selectedCategoryId === cat.id
                      ? "bg-primary/10 text-primary"
                      : "hover:bg-accent"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setPage(1);
                      setSelectedCategoryId(cat.id);
                    }}
                    className="flex-1 truncate text-left font-medium"
                  >
                    {cat.name}
                  </button>
                  {canEdit && (
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        aria-label={`Move ${cat.name} up`}
                        disabled={idx === 0}
                        onClick={() => void handleMoveCategory(idx, -1)}
                        className="rounded p-1 text-muted-foreground hover:bg-background disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${cat.name} down`}
                        disabled={idx === categories.length - 1}
                        onClick={() => void handleMoveCategory(idx, 1)}
                        className="rounded p-1 text-muted-foreground hover:bg-background disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${cat.name}`}
                        onClick={() => void handleDeleteCategory(cat.id)}
                        className="rounded p-1 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Items Panel */}
        <Card className="lg:col-span-8">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">
                  Menu Items ({totalItems})
                </CardTitle>
                <CardDescription>
                  Prices are formatted in {menu.currency}
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search items..."
                    value={search}
                    onChange={(e) => {
                      setPage(1);
                      setSearch(e.target.value);
                    }}
                    className="h-9 w-48 pl-8"
                  />
                </div>
                <select
                  aria-label="Filter by availability"
                  value={availabilityFilter}
                  onChange={(e) => {
                    setPage(1);
                    setAvailabilityFilter(e.target.value);
                  }}
                  className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
                >
                  <option value="">All availability</option>
                  <option value="true">Available</option>
                  <option value="false">Unavailable</option>
                </select>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {items.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {categories.length === 0
                  ? "Add a category on the left before creating menu items."
                  : "No items match your current filter."}
              </p>
            ) : (
              <div className="divide-y">
                {items.map((item) => (
                  <div key={item.id} className="space-y-2 py-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{item.name}</span>
                          {item.dietary_label !== "unknown" && (
                            <Badge variant="outline" className="text-[11px]">
                              {item.dietary_label}
                            </Badge>
                          )}
                        </div>
                        {item.description && (
                          <p className="text-xs text-muted-foreground">
                            {item.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="font-semibold tabular-nums">
                          {formatPrice(item.price, item.currency)}
                        </span>
                        <Button
                          size="sm"
                          variant={item.is_available ? "secondary" : "outline"}
                          onClick={() => void handleToggleAvailability(item)}
                        >
                          {item.is_available ? "Available" : "Unavailable"}
                        </Button>
                        {canEdit && (
                          <>
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={`Edit ${item.name}`}
                              onClick={() => openEditItemModal(item)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={`Delete ${item.name}`}
                              onClick={() => void handleDeleteItem(item.id)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Variants */}
                    <div className="flex flex-wrap items-center gap-2 pl-2">
                      {item.variants.map((v) => (
                        <Badge
                          key={v.id}
                          variant="outline"
                          className="gap-1.5 text-xs"
                        >
                          <span>
                            {v.name}: {formatPrice(v.price, item.currency)}
                          </span>
                          {canEdit && (
                            <button
                              type="button"
                              aria-label={`Remove variant ${v.name}`}
                              onClick={() =>
                                void handleDeleteVariant(item.id, v.id)
                              }
                              className="text-muted-foreground hover:text-destructive"
                            >
                              &times;
                            </button>
                          )}
                        </Badge>
                      ))}
                      {canEdit && variantItemId !== item.id && (
                        <button
                          type="button"
                          onClick={() => setVariantItemId(item.id)}
                          className="text-xs text-primary hover:underline"
                        >
                          + Add variant
                        </button>
                      )}
                    </div>

                    {canEdit && variantItemId === item.id && (
                      <form
                        onSubmit={(e) => void handleAddVariant(e, item.id)}
                        className="flex flex-wrap items-center gap-2 pl-2 pt-1"
                      >
                        <Input
                          placeholder="Variant (e.g. Large)"
                          value={variantName}
                          onChange={(e) => setVariantName(e.target.value)}
                          className="h-8 w-40"
                        />
                        <Input
                          placeholder="Price"
                          value={variantPrice}
                          onChange={(e) => setVariantPrice(e.target.value)}
                          className="h-8 w-28"
                        />
                        <Button type="submit" size="sm">
                          Save
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setVariantItemId(null)}
                        >
                          Cancel
                        </Button>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            )}

            {totalPages > 1 && (
              <div className="flex items-center justify-end gap-2 pt-2">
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
          </CardContent>
        </Card>
      </div>

      {/* Add/Edit Item Modal */}
      {itemModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="item-modal-title"
        >
          <Card className="w-full max-w-lg">
            <CardHeader>
              <CardTitle id="item-modal-title">
                {editingItem ? "Edit Menu Item" : "Add Menu Item"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveItem} className="space-y-4">
                {itemError && (
                  <div
                    role="alert"
                    className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                  >
                    {itemError}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="item_category">Category *</Label>
                  <select
                    id="item_category"
                    value={itemCategoryId}
                    onChange={(e) => setItemCategoryId(e.target.value)}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="item_name">Item name *</Label>
                    <Input
                      id="item_name"
                      required
                      value={itemName}
                      onChange={(e) => setItemName(e.target.value)}
                      placeholder="Paneer Tikka"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="item_price">
                      Price ({menu.currency}) *
                    </Label>
                    <Input
                      id="item_price"
                      required
                      value={itemPrice}
                      onChange={(e) => setItemPrice(e.target.value)}
                      placeholder="220.00"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="item_desc">Description</Label>
                  <Input
                    id="item_desc"
                    value={itemDesc}
                    onChange={(e) => setItemDesc(e.target.value)}
                    placeholder="Chargrilled cottage cheese"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="item_dietary">Dietary label</Label>
                    <select
                      id="item_dietary"
                      value={itemDietary}
                      onChange={(e) =>
                        setItemDietary(e.target.value as DietaryLabel)
                      }
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="unknown">Not specified</option>
                      <option value="vegetarian">Vegetarian</option>
                      <option value="non_vegetarian">Non-Vegetarian</option>
                      <option value="vegan">Vegan</option>
                      <option value="gluten_free">Gluten-Free</option>
                    </select>
                  </div>

                  <div className="flex items-end pb-2">
                    <label className="flex items-center gap-2 text-sm font-medium">
                      <input
                        type="checkbox"
                        checked={itemAvailable}
                        onChange={(e) => setItemAvailable(e.target.checked)}
                        className="h-4 w-4 rounded border-input"
                      />
                      Available for ordering
                    </label>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setItemModalOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={itemSubmitting}>
                    {itemSubmitting ? "Saving..." : "Save item"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
