"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Image as ImageIcon, Plus, Upload, X } from "lucide-react";
import { SHOP_LIMITS, type ApiSuccess } from "@chowk/shared";
import type {
  CatalogCategoryInput,
  CatalogCategoryRecord,
  CatalogItemInput,
  CatalogItemRecord,
} from "../../lib/admin-types";
import { useAuth } from "../../lib/auth-context";
import { extractFieldErrors, friendlyErrorMessage } from "../../lib/error-helpers";
import { formatPrice } from "../../lib/shop-helpers";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card } from "../ui/card";
import { DataTable, type DataTableColumn } from "../ui/data-table";
import { ConfirmDialog, FormDialog } from "../ui/dialog";
import { FilterBar } from "../ui/filter-bar";
import { FormSection } from "../ui/form-section";
import { Input } from "../ui/input";
import { LocalizedField } from "../ui/localized-field";
import { PageLoader } from "../ui/page-loader";
import { RowActionsMenu } from "../ui/row-actions-menu";
import { Select } from "../ui/select";
import { Switch } from "../ui/switch";
import { Textarea } from "../ui/textarea";
import { useToast } from "../ui/toast";
import { ImageUploadField } from "./image-upload-field";

interface ItemFormState {
  _id?: string;
  nameEn: string;
  nameNe: string;
  descEn: string;
  descNe: string;
  price: string;
  imageUrl: string;
  categoryId: string;
  available: boolean;
  featured: boolean;
  tags: string[];
}

const EMPTY_ITEM_FORM: ItemFormState = {
  nameEn: "",
  nameNe: "",
  descEn: "",
  descNe: "",
  price: "",
  imageUrl: "",
  categoryId: "",
  available: true,
  featured: false,
  tags: [],
};

function parseBulkCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

interface ParsedBulkRow {
  lineNumber: number;
  nameEn: string;
  price?: number;
  categoryName: string;
  error?: string;
}

function parseBulkLines(rawText: string): ParsedBulkRow[] {
  const rawLines = rawText.split(/\r?\n/);
  const rows: ParsedBulkRow[] = [];
  rawLines.forEach((raw, idx) => {
    const line = raw.trim();
    if (!line) return;
    const parts = parseBulkCsvLine(line);
    const nameEn = parts[0] ?? "";
    if (!nameEn) {
      rows.push({
        lineNumber: idx + 1,
        nameEn: "",
        categoryName: "",
        error: "Item name is required.",
      });
      return;
    }
    const priceRaw = parts[1] ?? "";
    const price = priceRaw ? Number(priceRaw) : undefined;
    if (priceRaw && (Number.isNaN(price) || (price as number) < 0)) {
      rows.push({
        lineNumber: idx + 1,
        nameEn,
        categoryName: parts[2] ?? "",
        error: `Invalid price "${priceRaw}".`,
      });
      return;
    }
    rows.push({
      lineNumber: idx + 1,
      nameEn,
      price,
      categoryName: parts[2] ?? "",
    });
  });
  return rows;
}

export function CatalogEditor({ shopId }: { shopId: string }) {
  const { authedFetch, hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const canCreate = hasPermission("catalog:create");
  const canUpdate = hasPermission("catalog:update");
  const canDelete = hasPermission("catalog:delete");

  // Categories state
  const [newCatEn, setNewCatEn] = useState("");
  const [newCatNe, setNewCatNe] = useState("");
  const [reordering, setReordering] = useState(false);
  const addCatInFlightRef = useRef(false);

  const [renameCat, setRenameCat] = useState<CatalogCategoryRecord | null>(null);
  const [renameEn, setRenameEn] = useState("");
  const [renameNe, setRenameNe] = useState("");
  const [deleteCatTarget, setDeleteCatTarget] = useState<CatalogCategoryRecord | null>(null);

  // Items filter & pagination state
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [filterCat, setFilterCat] = useState("");
  const [filterAvail, setFilterAvail] = useState("");
  const [filterFeatured, setFilterFeatured] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Item modal state
  const [itemDialogOpen, setItemDialogOpen] = useState(false);
  const [itemForm, setItemForm] = useState<ItemFormState>(EMPTY_ITEM_FORM);
  const [initialItemForm, setInitialItemForm] = useState<ItemFormState>(EMPTY_ITEM_FORM);
  const [tagDraft, setTagDraft] = useState("");
  const [itemErrors, setItemErrors] = useState<Record<string, string>>({});
  const [itemFormError, setItemFormError] = useState<string | null>(null);
  const [deleteItemTarget, setDeleteItemTarget] = useState<CatalogItemRecord | null>(null);

  // Bulk add modal state
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkError, setBulkError] = useState<string | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ["catalog", shopId, "categories"],
    queryFn: () => authedFetch<CatalogCategoryRecord[]>(`shops/${shopId}/categories?limit=100`),
  });

  const itemParams = new URLSearchParams({ page: String(page), limit: "20" });
  if (debouncedQ) itemParams.set("q", debouncedQ);
  if (filterCat) itemParams.set("category", filterCat);
  if (filterAvail) itemParams.set("available", filterAvail);
  if (filterFeatured) itemParams.set("featured", filterFeatured);

  const itemsQuery = useQuery({
    queryKey: [
      "catalog",
      shopId,
      "items",
      debouncedQ,
      filterCat,
      filterAvail,
      filterFeatured,
      page,
    ],
    queryFn: () =>
      authedFetch<CatalogItemRecord[]>(`shops/${shopId}/items?${itemParams.toString()}`),
  });

  const categories = useMemo(
    () => [...(categoriesQuery.data?.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder),
    [categoriesQuery.data],
  );

  const categoryMap = useMemo(() => {
    const map = new Map<string, CatalogCategoryRecord>();
    for (const c of categories) map.set(c._id, c);
    return map;
  }, [categories]);

  const items = itemsQuery.data?.data ?? [];
  const itemsMeta = itemsQuery.data?.meta;

  const invalidateCatalog = () => {
    queryClient.invalidateQueries({ queryKey: ["catalog", shopId] });
  };

  const addCatMutation = useMutation({
    mutationFn: (payload: CatalogCategoryInput) =>
      authedFetch<CatalogCategoryRecord>(`shops/${shopId}/categories`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setNewCatEn("");
      setNewCatNe("");
      invalidateCatalog();
      showToast("Category added.", "success");
    },
    onError: (err) => showToast(friendlyErrorMessage(err), "error"),
  });

  const updateCatMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<CatalogCategoryInput> }) =>
      authedFetch<CatalogCategoryRecord>(`shops/${shopId}/categories/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setRenameCat(null);
      invalidateCatalog();
      showToast("Category updated.", "success");
    },
    onError: (err) => showToast(friendlyErrorMessage(err), "error"),
  });

  const deleteCatMutation = useMutation({
    mutationFn: (id: string) =>
      authedFetch(`shops/${shopId}/categories/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      setDeleteCatTarget(null);
      invalidateCatalog();
      showToast("Category deleted.", "success");
    },
    onError: (err) => {
      setDeleteCatTarget(null);
      showToast(friendlyErrorMessage(err), "error");
    },
  });

  const saveItemMutation = useMutation({
    mutationFn: ({ id, payload }: { id?: string; payload: CatalogItemInput }) =>
      id
        ? authedFetch<CatalogItemRecord>(`shops/${shopId}/items/${id}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
          })
        : authedFetch<CatalogItemRecord>(`shops/${shopId}/items`, {
            method: "POST",
            body: JSON.stringify(payload),
          }),
    onSuccess: () => {
      setItemDialogOpen(false);
      invalidateCatalog();
      showToast("Item saved.", "success");
    },
    onError: (err) => {
      setItemErrors(extractFieldErrors(err));
      setItemFormError(friendlyErrorMessage(err, "Unable to save item."));
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: (id: string) => authedFetch(`shops/${shopId}/items/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      setDeleteItemTarget(null);
      invalidateCatalog();
      showToast("Item deleted.", "success");
    },
    onError: (err) => showToast(friendlyErrorMessage(err), "error"),
  });

  const bulkPreviewRows = useMemo(() => parseBulkLines(bulkText), [bulkText]);
  const bulkHasErrors =
    bulkPreviewRows.some((r) => Boolean(r.error)) ||
    bulkPreviewRows.length > SHOP_LIMITS.BULK_CREATE;

  const bulkMutation = useMutation({
    mutationFn: async (rows: ParsedBulkRow[]) => {
      if (rows.length === 0) throw new Error("Enter at least one line.");
      if (rows.length > SHOP_LIMITS.BULK_CREATE) {
        throw new Error(`Maximum ${SHOP_LIMITS.BULK_CREATE} items per bulk upload.`);
      }
      const firstErr = rows.find((r) => r.error);
      if (firstErr) {
        throw new Error(`Line ${firstErr.lineNumber}: ${firstErr.error}`);
      }

      const existingByName = new Map<string, string>();
      for (const cat of categories) {
        if (cat.name.en) existingByName.set(cat.name.en.trim().toLowerCase(), cat._id);
      }

      const missingCatNames = [
        ...new Set(
          rows
            .map((p) => p.categoryName)
            .filter((name) => name && !existingByName.has(name.toLowerCase())),
        ),
      ];

      let nextOrder = categories.length;
      for (const catName of missingCatNames) {
        const created = await authedFetch<CatalogCategoryRecord>(`shops/${shopId}/categories`, {
          method: "POST",
          body: JSON.stringify({ name: { en: catName, ne: catName }, sortOrder: nextOrder++ }),
        });
        existingByName.set(catName.toLowerCase(), created.data._id);
      }

      const payload: CatalogItemInput[] = rows.map((entry, idx) => ({
        name: { en: entry.nameEn, ne: entry.nameEn },
        ...(entry.price !== undefined ? { price: entry.price } : {}),
        ...(entry.categoryName
          ? { categoryId: existingByName.get(entry.categoryName.toLowerCase()) ?? null }
          : {}),
        available: true,
        featured: false,
        sortOrder: (itemsMeta?.total ?? items.length) + idx,
      }));

      return authedFetch<CatalogItemRecord[]>(`shops/${shopId}/items/bulk`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
    },
    onSuccess: (res) => {
      setBulkOpen(false);
      setBulkText("");
      setBulkError(null);
      invalidateCatalog();
      showToast(`Added ${res.data.length} items.`, "success");
    },
    onError: (err) => {
      setBulkError(friendlyErrorMessage(err, "Bulk upload failed."));
    },
  });

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCatEn.trim() || addCatInFlightRef.current || addCatMutation.isPending) return;
    addCatInFlightRef.current = true;
    try {
      await addCatMutation.mutateAsync({
        name: { en: newCatEn.trim(), ne: newCatNe.trim() },
        sortOrder: categories.length,
      });
    } finally {
      addCatInFlightRef.current = false;
    }
  };

  const handleMoveCategory = async (index: number, direction: -1 | 1) => {
    if (reordering) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= categories.length) return;
    const current = categories[index];
    const neighbor = categories[targetIndex];
    if (!current || !neighbor) return;

    const queryKey = ["catalog", shopId, "categories"];
    const previous = queryClient.getQueryData<ApiSuccess<CatalogCategoryRecord[]>>(queryKey);

    if (previous) {
      const nextList = previous.data.map((c) => {
        if (c._id === current._id) return { ...c, sortOrder: neighbor.sortOrder };
        if (c._id === neighbor._id) return { ...c, sortOrder: current.sortOrder };
        return c;
      });
      queryClient.setQueryData(queryKey, { ...previous, data: nextList });
    }

    setReordering(true);
    try {
      await Promise.all([
        authedFetch(`shops/${shopId}/categories/${current._id}`, {
          method: "PATCH",
          body: JSON.stringify({ sortOrder: neighbor.sortOrder }),
        }),
        authedFetch(`shops/${shopId}/categories/${neighbor._id}`, {
          method: "PATCH",
          body: JSON.stringify({ sortOrder: current.sortOrder }),
        }),
      ]);
      invalidateCatalog();
    } catch (err) {
      if (previous) queryClient.setQueryData(queryKey, previous);
      showToast(friendlyErrorMessage(err), "error");
    } finally {
      setReordering(false);
    }
  };

  const openCreateItem = () => {
    setItemErrors({});
    setItemFormError(null);
    setTagDraft("");
    setItemForm(EMPTY_ITEM_FORM);
    setInitialItemForm(EMPTY_ITEM_FORM);
    setItemDialogOpen(true);
  };

  const openEditItem = (item: CatalogItemRecord) => {
    setItemErrors({});
    setItemFormError(null);
    setTagDraft("");
    const next: ItemFormState = {
      _id: item._id,
      nameEn: item.name.en ?? "",
      nameNe: item.name.ne ?? "",
      descEn: item.description?.en ?? "",
      descNe: item.description?.ne ?? "",
      price: item.price !== undefined ? String(item.price) : "",
      imageUrl: item.imageUrl ?? "",
      categoryId: item.categoryId ?? "",
      available: item.available,
      featured: item.featured,
      tags: [...item.tags],
    };
    setItemForm(next);
    setInitialItemForm(next);
    setItemDialogOpen(true);
  };

  const addTagChip = (raw: string) => {
    const cleaned = raw.trim().replace(/,+$/, "").trim();
    if (!cleaned) return;
    setItemForm((prev) =>
      prev.tags.includes(cleaned) ? prev : { ...prev, tags: [...prev.tags, cleaned] },
    );
    setTagDraft("");
  };

  const handleTagKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTagChip(tagDraft);
    } else if (e.key === "Backspace" && !tagDraft && itemForm.tags.length > 0) {
      setItemForm((prev) => ({ ...prev, tags: prev.tags.slice(0, -1) }));
    }
  };

  const handleSaveItem = async (e: FormEvent) => {
    e.preventDefault();
    setItemErrors({});
    setItemFormError(null);

    if (!itemForm.nameEn.trim()) {
      setItemErrors({ "name.en": "Item name (English) is required." });
      return;
    }

    const priceTrimmed = itemForm.price.trim();
    let parsedPrice: number | undefined;
    if (priceTrimmed) {
      parsedPrice = Number(priceTrimmed);
      if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
        setItemErrors({ price: "Enter a non-negative price." });
        return;
      }
    }

    const finalTags = tagDraft.trim()
      ? [...new Set([...itemForm.tags, tagDraft.trim()])]
      : itemForm.tags;

    const payload: CatalogItemInput = {
      name: { en: itemForm.nameEn.trim(), ne: itemForm.nameNe.trim() },
      ...(itemForm.descEn.trim() || itemForm.descNe.trim()
        ? { description: { en: itemForm.descEn.trim(), ne: itemForm.descNe.trim() } }
        : {}),
      ...(parsedPrice !== undefined ? { price: parsedPrice } : {}),
      ...(itemForm.imageUrl.trim() ? { imageUrl: itemForm.imageUrl.trim() } : {}),
      categoryId: itemForm.categoryId || null,
      available: itemForm.available,
      featured: itemForm.featured,
      tags: finalTags,
      ...(itemForm._id ? {} : { sortOrder: itemsMeta?.total ?? items.length }),
    };

    await saveItemMutation.mutateAsync({ id: itemForm._id, payload });
  };

  const itemDirty =
    JSON.stringify(itemForm) !== JSON.stringify(initialItemForm) || tagDraft.trim().length > 0;
  const renameDirty = Boolean(
    renameCat && (renameEn !== (renameCat.name.en ?? "") || renameNe !== (renameCat.name.ne ?? "")),
  );
  const hasActiveItemFilters = Boolean(debouncedQ || filterCat || filterAvail || filterFeatured);
  const showItemFilters = (itemsMeta?.total ?? items.length) > 0 || hasActiveItemFilters;

  const itemColumns: DataTableColumn<CatalogItemRecord>[] = [
    {
      key: "item",
      header: "Item",
      render: (item) => {
        const showNe = Boolean(item.name.ne && item.name.ne.trim() !== item.name.en.trim());
        return (
          <div className="flex items-center gap-3">
            {item.imageUrl ? (
              <img
                src={item.imageUrl}
                alt={item.name.en}
                className="h-10 w-10 shrink-0 rounded-lg border border-border object-cover"
              />
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground">
                <ImageIcon className="h-4 w-4" aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate font-semibold text-foreground">{item.name.en}</p>
              {showNe ? (
                <p className="truncate text-xs text-muted-foreground">{item.name.ne}</p>
              ) : null}
            </div>
          </div>
        );
      },
    },
    {
      key: "category",
      header: "Category",
      render: (item) => {
        const cat = item.categoryId ? categoryMap.get(item.categoryId) : null;
        return <span className="text-muted-foreground">{cat ? cat.name.en : "—"}</span>;
      },
    },
    {
      key: "price",
      header: "Price",
      render: (item) => (
        <span className="font-medium text-foreground">{formatPrice(item.price) ?? "—"}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (item) => (
        <div className="flex flex-wrap gap-1">
          <Badge variant={item.available ? "success" : "neutral"}>
            {item.available ? "Available" : "Hidden"}
          </Badge>
          {item.featured ? <Badge variant="info">Featured</Badge> : null}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (item) => (
        <RowActionsMenu
          menuLabel={`Actions for ${item.name.en}`}
          overflowActions={
            canDelete
              ? [
                  {
                    label: "Delete",
                    destructive: true,
                    onClick: () => setDeleteItemTarget(item),
                  },
                ]
              : []
          }
        >
          {canUpdate ? (
            <Button size="sm" variant="secondary" onClick={() => openEditItem(item)}>
              Edit
            </Button>
          ) : null}
        </RowActionsMenu>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <FormSection
        title="Categories"
        description="Organize your catalog items into ordered categories."
      >
        {canCreate ? (
          <form
            onSubmit={handleAddCategory}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="min-w-0 flex-1">
              <LocalizedField
                label="New category"
                required
                enValue={newCatEn}
                neValue={newCatNe}
                onEnChange={setNewCatEn}
                onNeChange={setNewCatNe}
                placeholderEn="e.g. Momo"
                placeholderNe="मोमो"
              />
            </div>
            <Button
              type="submit"
              loading={addCatMutation.isPending}
              disabled={!newCatEn.trim()}
              className="shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add category</span>
            </Button>
          </form>
        ) : null}

        {categoriesQuery.isLoading ? (
          <PageLoader label="Loading categories..." fullScreen={false} />
        ) : categories.length === 0 ? (
          <p className="text-sm text-muted-foreground">No categories yet.</p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {categories.map((cat, idx) => {
              const showNe = Boolean(cat.name.ne && cat.name.ne.trim() !== cat.name.en.trim());
              return (
                <li
                  key={cat._id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">{cat.name.en}</p>
                    {showNe ? (
                      <p className="truncate text-xs text-muted-foreground">{cat.name.ne}</p>
                    ) : null}
                  </div>
                  <RowActionsMenu
                    menuLabel={`Actions for ${cat.name.en}`}
                    overflowActions={[
                      ...(canUpdate
                        ? [
                            {
                              label: "Rename",
                              onClick: () => {
                                setRenameCat(cat);
                                setRenameEn(cat.name.en ?? "");
                                setRenameNe(cat.name.ne ?? "");
                              },
                            },
                          ]
                        : []),
                      ...(canDelete
                        ? [
                            {
                              label: "Delete",
                              destructive: true,
                              onClick: () => setDeleteCatTarget(cat),
                            },
                          ]
                        : []),
                    ]}
                  >
                    {canUpdate ? (
                      <>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={idx === 0 || reordering}
                          onClick={() => handleMoveCategory(idx, -1)}
                          title="Move up"
                          aria-label={`Move ${cat.name.en} up`}
                          className="min-w-9 px-2"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={idx === categories.length - 1 || reordering}
                          onClick={() => handleMoveCategory(idx, 1)}
                          title="Move down"
                          aria-label={`Move ${cat.name.en} down`}
                          className="min-w-9 px-2"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </>
                    ) : null}
                  </RowActionsMenu>
                </li>
              );
            })}
          </ul>
        )}
      </FormSection>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-semibold text-foreground">Items</h2>
            <p className="text-sm text-muted-foreground">
              Manage menu or product entries, pricing, and availability.
            </p>
          </div>
          {canCreate ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setBulkOpen(true)}>
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Bulk add</span>
              </Button>
              <Button onClick={openCreateItem}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add item</span>
              </Button>
            </div>
          ) : null}
        </div>

        {showItemFilters ? (
          <FilterBar
            columns={4}
            hasActiveFilters={hasActiveItemFilters}
            onClear={() => {
              setSearchInput("");
              setDebouncedQ("");
              setFilterCat("");
              setFilterAvail("");
              setFilterFeatured("");
              setPage(1);
            }}
          >
            <Input
              label="Search items"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Item name"
            />
            <Select
              label="Category"
              value={filterCat}
              onChange={(e) => {
                setFilterCat(e.target.value);
                setPage(1);
              }}
              options={[
                { value: "", label: "All categories" },
                ...categories.map((c) => ({ value: c._id, label: c.name.en })),
              ]}
            />
            <Select
              label="Availability"
              value={filterAvail}
              onChange={(e) => {
                setFilterAvail(e.target.value);
                setPage(1);
              }}
              options={[
                { value: "", label: "All" },
                { value: "true", label: "Available" },
                { value: "false", label: "Hidden" },
              ]}
            />
            <Select
              label="Featured"
              value={filterFeatured}
              onChange={(e) => {
                setFilterFeatured(e.target.value);
                setPage(1);
              }}
              options={[
                { value: "", label: "All" },
                { value: "true", label: "Featured only" },
              ]}
            />
          </FilterBar>
        ) : null}

        <DataTable
          items={items}
          getKey={(item) => item._id}
          columns={itemColumns}
          isLoading={itemsQuery.isLoading}
          isError={itemsQuery.isError}
          onRetry={() => void itemsQuery.refetch()}
          loadingLabel="Loading items..."
          errorTitle="Could not load catalog items."
          emptyTitle={hasActiveItemFilters ? "No items match" : "No items yet"}
          emptyDescription="Add an item or adjust your filters."
          page={itemsMeta?.page}
          totalPages={itemsMeta?.totalPages}
          onPageChange={setPage}
          renderMobileCard={(item) => {
            const cat = item.categoryId ? categoryMap.get(item.categoryId) : null;
            const showNe = Boolean(item.name.ne && item.name.ne.trim() !== item.name.en.trim());
            return (
              <Card key={item._id} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name.en}
                        className="h-11 w-11 shrink-0 rounded-lg border border-border object-cover"
                      />
                    ) : (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground">
                        <ImageIcon className="h-4 w-4" aria-hidden="true" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">{item.name.en}</p>
                      {showNe ? (
                        <p className="truncate text-xs text-muted-foreground">{item.name.ne}</p>
                      ) : null}
                      <p className="text-xs text-muted-foreground">
                        {cat ? cat.name.en : "Uncategorized"} · {formatPrice(item.price) ?? "—"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <Badge variant={item.available ? "success" : "neutral"}>
                    {item.available ? "Available" : "Hidden"}
                  </Badge>
                  {item.featured ? <Badge variant="info">Featured</Badge> : null}
                </div>

                <RowActionsMenu
                  menuLabel={`Actions for ${item.name.en}`}
                  overflowActions={
                    canDelete
                      ? [
                          {
                            label: "Delete",
                            destructive: true,
                            onClick: () => setDeleteItemTarget(item),
                          },
                        ]
                      : []
                  }
                >
                  {canUpdate ? (
                    <Button size="sm" variant="secondary" onClick={() => openEditItem(item)}>
                      Edit
                    </Button>
                  ) : null}
                </RowActionsMenu>
              </Card>
            );
          }}
        />
      </div>

      {/* Rename Category Modal */}
      <FormDialog
        open={Boolean(renameCat)}
        onClose={() => setRenameCat(null)}
        onSubmit={async () => {
          if (!renameCat || !renameEn.trim()) return;
          await updateCatMutation.mutateAsync({
            id: renameCat._id,
            payload: { name: { en: renameEn.trim(), ne: renameNe.trim() } },
          });
        }}
        title="Rename category"
        dirty={renameDirty}
        isPending={updateCatMutation.isPending}
        submitLabel="Save"
      >
        <LocalizedField
          label="Category name"
          required
          enValue={renameEn}
          neValue={renameNe}
          onEnChange={setRenameEn}
          onNeChange={setRenameNe}
        />
      </FormDialog>

      <ConfirmDialog
        open={Boolean(deleteCatTarget)}
        onClose={() => setDeleteCatTarget(null)}
        onConfirm={() => deleteCatTarget && deleteCatMutation.mutateAsync(deleteCatTarget._id)}
        title="Delete category"
        description={`Delete "${deleteCatTarget?.name.en}"? Categories with assigned items cannot be deleted — reassign or remove those items first.`}
        confirmLabel="Delete"
        isPending={deleteCatMutation.isPending}
      />

      {/* Add/Edit Item Modal */}
      <FormDialog
        open={itemDialogOpen}
        onClose={() => setItemDialogOpen(false)}
        onSubmit={handleSaveItem}
        title={itemForm._id ? "Edit item" : "Add item"}
        error={itemFormError}
        dirty={itemDirty}
        isPending={saveItemMutation.isPending}
        submitLabel="Save item"
        maxWidth="2xl"
      >
        <LocalizedField
          label="Name"
          required
          enValue={itemForm.nameEn}
          neValue={itemForm.nameNe}
          onEnChange={(nameEn) => setItemForm({ ...itemForm, nameEn })}
          onNeChange={(nameNe) => setItemForm({ ...itemForm, nameNe })}
          errorEn={itemErrors["name.en"] ?? itemErrors.name}
          errorNe={itemErrors["name.ne"]}
        />

        <LocalizedField
          label="Description"
          multiline
          enValue={itemForm.descEn}
          neValue={itemForm.descNe}
          onEnChange={(descEn) => setItemForm({ ...itemForm, descEn })}
          onNeChange={(descNe) => setItemForm({ ...itemForm, descNe })}
          errorEn={itemErrors["description.en"] ?? itemErrors.description}
          errorNe={itemErrors["description.ne"]}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="item-price" className="block text-sm font-medium text-foreground">
              Price
            </label>
            <div
              className={`flex min-h-11 items-center overflow-hidden rounded-[10px] border bg-card focus-within:ring-2 focus-within:ring-ring md:min-h-10 ${
                itemErrors.price ? "border-destructive" : "border-input"
              }`}
            >
              <span className="border-r border-border bg-muted px-3 py-2 text-sm font-medium text-muted-foreground">
                Rs.
              </span>
              <input
                id="item-price"
                type="text"
                inputMode="decimal"
                value={itemForm.price}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "" || /^\d*(\.\d{0,2})?$/.test(val)) {
                    setItemForm({ ...itemForm, price: val });
                  }
                }}
                placeholder="0.00"
                aria-invalid={itemErrors.price ? true : undefined}
                className="w-full bg-transparent px-3 py-2 text-base text-foreground placeholder:text-placeholder focus:outline-none"
              />
            </div>
            {itemErrors.price ? (
              <p className="text-xs font-medium text-destructive">{itemErrors.price}</p>
            ) : null}
          </div>

          <Select
            label="Category"
            value={itemForm.categoryId}
            onChange={(e) => setItemForm({ ...itemForm, categoryId: e.target.value })}
            options={[
              { value: "", label: "Uncategorized" },
              ...categories.map((c) => ({ value: c._id, label: c.name.en })),
            ]}
          />
        </div>

        <ImageUploadField
          label="Image"
          compact
          value={itemForm.imageUrl}
          onChange={(imageUrl) => setItemForm({ ...itemForm, imageUrl })}
          error={itemErrors.imageUrl}
          previewAlt="Item preview"
          previewClassName="aspect-square w-20"
        />

        <div className="space-y-2">
          <label htmlFor="item-tags-input" className="block text-sm font-medium text-foreground">
            Tags
          </label>
          <div className="flex flex-wrap items-center gap-1.5 rounded-[10px] border border-input bg-card p-2 focus-within:ring-2 focus-within:ring-ring">
            {itemForm.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-lg bg-accent-surface px-2.5 py-1 text-xs font-medium text-primary-text"
              >
                <span>{tag}</span>
                <button
                  type="button"
                  aria-label={`Remove tag ${tag}`}
                  onClick={() =>
                    setItemForm((prev) => ({
                      ...prev,
                      tags: prev.tags.filter((t) => t !== tag),
                    }))
                  }
                  className="inline-flex h-4 w-4 items-center justify-center rounded hover:bg-muted"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            ))}
            <input
              id="item-tags-input"
              type="text"
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              onKeyDown={handleTagKeyDown}
              onBlur={() => addTagChip(tagDraft)}
              placeholder={itemForm.tags.length === 0 ? "Type tag and press Enter or comma" : ""}
              className="min-w-32 flex-1 bg-transparent px-1.5 py-1 text-sm text-foreground placeholder:text-placeholder focus:outline-none"
            />
          </div>
          <p className="text-xs text-muted-foreground">Press Enter or comma to add a tag.</p>
        </div>

        <div className="space-y-3 rounded-xl border border-border p-3">
          <div className="space-y-1">
            <Switch
              checked={itemForm.available}
              onChange={(available) => setItemForm({ ...itemForm, available })}
              label="Available"
            />
            <p className="text-xs text-muted-foreground">
              Shown on your public menu or catalog when turned on.
            </p>
          </div>
          <div className="space-y-1 border-t border-border pt-3">
            <Switch
              checked={itemForm.featured}
              onChange={(featured) => setItemForm({ ...itemForm, featured })}
              label="Featured"
            />
            <p className="text-xs text-muted-foreground">
              Highlighted on your shop home page featured section.
            </p>
          </div>
        </div>
      </FormDialog>

      <ConfirmDialog
        open={Boolean(deleteItemTarget)}
        onClose={() => setDeleteItemTarget(null)}
        onConfirm={() => deleteItemTarget && deleteItemMutation.mutateAsync(deleteItemTarget._id)}
        title="Delete item"
        description={`Delete "${deleteItemTarget?.name.en}" from the catalog?`}
        confirmLabel="Delete"
        isPending={deleteItemMutation.isPending}
      />

      {/* Bulk Add Modal */}
      <FormDialog
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        onSubmit={async () => {
          setBulkError(null);
          await bulkMutation.mutateAsync(bulkPreviewRows);
        }}
        title="Bulk add items"
        error={bulkError}
        dirty={Boolean(bulkText.trim())}
        isPending={bulkMutation.isPending}
        submitLabel="Add items"
        submitDisabled={bulkPreviewRows.length === 0 || bulkHasErrors}
        maxWidth="2xl"
      >
        <Textarea
          label="Items (one per line: Name, price, category)"
          rows={6}
          value={bulkText}
          onChange={(e) => setBulkText(e.target.value)}
          placeholder={'"Masala Tea, Large", 80, Drinks\nChicken Momo, 350, Momo'}
          hint={`Up to ${SHOP_LIMITS.BULK_CREATE} lines. Wrap names with commas in quotes. Missing categories are created automatically.`}
        />

        {bulkPreviewRows.length > 0 ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Preview ({bulkPreviewRows.length} lines)</span>
              {bulkPreviewRows.length > SHOP_LIMITS.BULK_CREATE ? (
                <span className="font-medium text-destructive">
                  Exceeds {SHOP_LIMITS.BULK_CREATE} line limit
                </span>
              ) : null}
            </div>
            <div className="max-h-48 overflow-auto rounded-xl border border-border">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted text-muted-foreground">
                    <th className="px-2.5 py-2">#</th>
                    <th className="px-2.5 py-2">Name</th>
                    <th className="px-2.5 py-2">Price</th>
                    <th className="px-2.5 py-2">Category</th>
                    <th className="px-2.5 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {bulkPreviewRows.map((row) => (
                    <tr key={row.lineNumber} className={row.error ? "bg-destructive/5" : ""}>
                      <td className="px-2.5 py-1.5 text-muted-foreground">{row.lineNumber}</td>
                      <td className="px-2.5 py-1.5 font-medium text-foreground">
                        {row.nameEn || "—"}
                      </td>
                      <td className="px-2.5 py-1.5 text-muted-foreground">
                        {row.price !== undefined ? row.price : "—"}
                      </td>
                      <td className="px-2.5 py-1.5 text-muted-foreground">
                        {row.categoryName || "—"}
                      </td>
                      <td className="px-2.5 py-1.5">
                        {row.error ? (
                          <span className="font-medium text-destructive">{row.error}</span>
                        ) : (
                          <span className="text-success">Ready</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </FormDialog>
    </div>
  );
}
