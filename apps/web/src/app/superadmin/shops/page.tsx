"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Plus } from "lucide-react";
import { BUSINESS_TYPES, ShopStatus, TemplateType } from "@chowk/shared";
import { Badge, type BadgeVariant } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { DataTable, type DataTableColumn } from "../../../components/ui/data-table";
import { ConfirmDialog } from "../../../components/ui/dialog";
import { FilterBar } from "../../../components/ui/filter-bar";
import { Input } from "../../../components/ui/input";
import { PageHeader } from "../../../components/ui/page-header";
import { PageLoader } from "../../../components/ui/page-loader";
import { RowActionsMenu } from "../../../components/ui/row-actions-menu";
import { Select } from "../../../components/ui/select";
import { useToast } from "../../../components/ui/toast";
import {
  formatBusinessType,
  formatShopStatus,
  formatTemplateType,
} from "../../../lib/admin-formatters";
import type { ShopRecord } from "../../../lib/admin-types";
import { useAuth } from "../../../lib/auth-context";
import { friendlyErrorMessage } from "../../../lib/error-helpers";

const STATUS_BADGE: Record<`${ShopStatus}`, BadgeVariant> = {
  ACTIVE: "success",
  DRAFT: "warning",
  SUSPENDED: "danger",
};

const VALID_STATUSES = new Set<string>(Object.values(ShopStatus));
const VALID_TEMPLATES = new Set<string>(Object.values(TemplateType));
const VALID_BUSINESS_TYPES = new Set<string>(BUSINESS_TYPES);

function parsePositiveInt(raw: string | null, fallback = 1): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : fallback;
}

function SuperadminShopsContent() {
  const { authedFetch, hasPermission } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const canCreate = hasPermission("shops:create");
  const canDelete = hasPermission("shops:delete");

  const rawStatus = searchParams.get("status") ?? "";
  const status = VALID_STATUSES.has(rawStatus) ? rawStatus : "";

  const rawTemplate = searchParams.get("templateType") ?? "";
  const templateType = VALID_TEMPLATES.has(rawTemplate) ? rawTemplate : "";

  const rawBusiness = searchParams.get("businessType") ?? "";
  const businessType = VALID_BUSINESS_TYPES.has(rawBusiness) ? rawBusiness : "";

  const urlQ = searchParams.get("q") ?? "";
  const page = parsePositiveInt(searchParams.get("page"), 1);

  const [qInput, setQInput] = useState(urlQ);
  const [deleteTarget, setDeleteTarget] = useState<ShopRecord | null>(null);

  useEffect(() => {
    setQInput(urlQ);
  }, [urlQ]);

  const updateUrl = (
    updates: Record<string, string | number | null>,
    mode: "push" | "replace" = "push",
  ) => {
    const next = new URLSearchParams();
    const merged: Record<string, string> = {
      q: urlQ,
      status,
      templateType,
      businessType,
      page: String(page),
    };
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === "" || (k === "page" && Number(v) <= 1)) {
        delete merged[k];
      } else {
        merged[k] = String(v);
      }
    }
    for (const [k, v] of Object.entries(merged)) {
      if (v && !(k === "page" && v === "1")) {
        next.set(k, v);
      }
    }
    const qs = next.toString();
    const target = qs ? `/superadmin/shops?${qs}` : "/superadmin/shops";
    if (mode === "replace") {
      router.replace(target);
    } else {
      router.push(target);
    }
  };

  const params = new URLSearchParams({ page: String(page), limit: "20" });
  if (urlQ.trim()) params.set("q", urlQ.trim());
  if (status) params.set("status", status);
  if (templateType) params.set("templateType", templateType);
  if (businessType) params.set("businessType", businessType);

  const shopsQuery = useQuery({
    queryKey: ["superadmin", "shops", urlQ, status, templateType, businessType, page],
    enabled: hasPermission("shops:read"),
    queryFn: () => authedFetch<ShopRecord[]>(`shops?${params.toString()}`),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => authedFetch(`shops/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ["superadmin", "shops"] });
      showToast("Shop deleted.", "success");
    },
    onError: (err) => {
      setDeleteTarget(null);
      showToast(friendlyErrorMessage(err), "error");
    },
  });

  const shops = shopsQuery.data?.data ?? [];
  const meta = shopsQuery.data?.meta;
  const hasActiveFilters = Boolean(urlQ || status || templateType || businessType);

  const columns: DataTableColumn<ShopRecord>[] = [
    {
      key: "shop",
      header: "Shop",
      render: (shop) => (
        <div>
          <p className="font-semibold text-foreground">{shop.name.en}</p>
          <p className="text-xs text-muted-foreground">/{shop.slug}</p>
        </div>
      ),
    },
    {
      key: "template",
      header: "Template",
      render: (shop) => (
        <span className="font-medium text-foreground">{formatTemplateType(shop.templateType)}</span>
      ),
    },
    {
      key: "business",
      header: "Business",
      render: (shop) => (
        <span className="text-muted-foreground">
          {(shop.businessTypes?.length ? shop.businessTypes : [shop.businessType])
            .map((b) => formatBusinessType(b))
            .join(", ")}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (shop) => (
        <Badge variant={STATUS_BADGE[shop.status]}>{formatShopStatus(shop.status)}</Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (shop) => (
        <RowActionsMenu
          menuLabel={`Actions for ${shop.name.en}`}
          overflowActions={
            canDelete
              ? [
                  {
                    label: "Delete",
                    destructive: true,
                    onClick: () => setDeleteTarget(shop),
                  },
                ]
              : []
          }
        >
          {shop.status === "ACTIVE" ? (
            <a
              href={`/${shop.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            >
              <span>Site</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          ) : null}
          <Link
            href={`/superadmin/shops/${shop._id}`}
            className="inline-flex min-h-9 items-center rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
          >
            Manage
          </Link>
        </RowActionsMenu>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Shops"
        actions={
          canCreate ? (
            <Link href="/superadmin/shops/new">
              <Button className="min-h-11 rounded-xl px-4 py-2 text-sm">
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>New shop</span>
              </Button>
            </Link>
          ) : undefined
        }
      />

      <FilterBar
        columns={4}
        hasActiveFilters={hasActiveFilters}
        onClear={() => router.push("/superadmin/shops")}
      >
        <Input
          label="Search"
          placeholder="Name or slug"
          value={qInput}
          onChange={(e) => {
            const val = e.target.value;
            setQInput(val);
            updateUrl({ q: val.trim() ? val : null, page: 1 }, "replace");
          }}
        />
        <Select
          label="Status"
          value={status}
          onChange={(e) => updateUrl({ status: e.target.value || null, page: 1 })}
          options={[
            { value: "", label: "All statuses" },
            ...Object.values(ShopStatus).map((s) => ({
              value: s,
              label: formatShopStatus(s),
            })),
          ]}
        />
        <Select
          label="Template"
          value={templateType}
          onChange={(e) => updateUrl({ templateType: e.target.value || null, page: 1 })}
          options={[
            { value: "", label: "All templates" },
            ...Object.values(TemplateType).map((t) => ({
              value: t,
              label: formatTemplateType(t),
            })),
          ]}
        />
        <Select
          label="Business type"
          value={businessType}
          onChange={(e) => updateUrl({ businessType: e.target.value || null, page: 1 })}
          options={[
            { value: "", label: "All business types" },
            ...BUSINESS_TYPES.map((b) => ({
              value: b,
              label: formatBusinessType(b),
            })),
          ]}
        />
      </FilterBar>

      <DataTable
        items={shops}
        getKey={(s) => s._id}
        columns={columns}
        isLoading={shopsQuery.isLoading}
        isError={shopsQuery.isError}
        onRetry={() => void shopsQuery.refetch()}
        loadingLabel="Loading shops..."
        errorTitle="Could not load shops."
        emptyTitle="No shops found"
        emptyDescription="Try adjusting your filters or create a new shop."
        page={meta?.page}
        totalPages={meta?.totalPages}
        onPageChange={(nextPage) => updateUrl({ page: nextPage })}
        renderMobileCard={(shop) => (
          <Card key={shop._id} className="space-y-3 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-foreground">{shop.name.en}</p>
                <p className="text-xs text-muted-foreground">/{shop.slug}</p>
              </div>
              <Badge variant={STATUS_BADGE[shop.status]}>{formatShopStatus(shop.status)}</Badge>
            </div>
            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
              <span>{formatTemplateType(shop.templateType)}</span>
              <span>·</span>
              <span>
                {(shop.businessTypes?.length ? shop.businessTypes : [shop.businessType])
                  .map((b) => formatBusinessType(b))
                  .join(", ")}
              </span>
            </div>
            <RowActionsMenu
              menuLabel={`Actions for ${shop.name.en}`}
              overflowActions={
                canDelete
                  ? [
                      {
                        label: "Delete",
                        destructive: true,
                        onClick: () => setDeleteTarget(shop),
                      },
                    ]
                  : []
              }
            >
              {shop.status === "ACTIVE" ? (
                <a
                  href={`/${shop.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-border px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted"
                >
                  <span>Site</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : null}
              <Link
                href={`/superadmin/shops/${shop._id}`}
                className="inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted"
              >
                Manage
              </Link>
            </RowActionsMenu>
          </Card>
        )}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
        title="Delete shop"
        description={`Soft-delete "${deleteTarget?.name.en}"? This hides the shop and frees its slug.`}
        confirmLabel="Delete"
        requireText={deleteTarget?.slug}
        requireTextLabel={
          deleteTarget ? `Type "${deleteTarget.slug}" to confirm deletion` : undefined
        }
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}

export default function SuperadminShopsPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading shops..." fullScreen={false} />}>
      <SuperadminShopsContent />
    </Suspense>
  );
}
