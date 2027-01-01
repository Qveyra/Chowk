"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import {
  BUSINESS_TYPES,
  type AdDto,
  type BusinessType,
  type PlatformSettings,
} from "@chowk/shared";
import { Badge } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { DataTable, type DataTableColumn } from "../../../components/ui/data-table";
import { ConfirmDialog, FormDialog } from "../../../components/ui/dialog";
import { FilterBar } from "../../../components/ui/filter-bar";
import { Input } from "../../../components/ui/input";
import { LocalizedField } from "../../../components/ui/localized-field";
import { PageHeader } from "../../../components/ui/page-header";
import { PageLoader } from "../../../components/ui/page-loader";
import { RowActionsMenu } from "../../../components/ui/row-actions-menu";
import { Select } from "../../../components/ui/select";
import { Switch } from "../../../components/ui/switch";
import { useToast } from "../../../components/ui/toast";
import { ImageUploadField } from "../../../components/admin/image-upload-field";
import { formatBusinessType } from "../../../lib/admin-formatters";
import { useAuth } from "../../../lib/auth-context";
import { extractFieldErrors, friendlyErrorMessage } from "../../../lib/error-helpers";

interface AdFormState {
  _id?: string;
  titleEn: string;
  titleNe: string;
  imageUrl: string;
  linkUrl: string;
  advertiserBusinessType: BusinessType;
  active: boolean;
  startsAt: string;
  endsAt: string;
}

const EMPTY_AD: AdFormState = {
  titleEn: "",
  titleNe: "",
  imageUrl: "",
  linkUrl: "",
  advertiserBusinessType: "OTHER",
  active: true,
  startsAt: "",
  endsAt: "",
};

function toDateInput(iso?: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

const VALID_ACTIVE = new Set<string>(["true", "false"]);
const VALID_BUSINESS_TYPES = new Set<string>(BUSINESS_TYPES);

function parsePositiveInt(raw: string | null, fallback = 1): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : fallback;
}

function SuperadminAdsContent() {
  const { authedFetch, hasPermission } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const canCreate = hasPermission("ads:create");
  const canUpdate = hasPermission("ads:update");
  const canDelete = hasPermission("ads:delete");

  const rawActive = searchParams.get("active") ?? "";
  const activeFilter = VALID_ACTIVE.has(rawActive) ? rawActive : "";

  const rawBiz = searchParams.get("businessType") ?? "";
  const businessFilter = VALID_BUSINESS_TYPES.has(rawBiz) ? rawBiz : "";

  const page = parsePositiveInt(searchParams.get("page"), 1);

  const updateUrl = (updates: Record<string, string | number | null>) => {
    const next = new URLSearchParams();
    const merged: Record<string, string> = {
      active: activeFilter,
      businessType: businessFilter,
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
      if (v && !(k === "page" && v === "1")) next.set(k, v);
    }
    const qs = next.toString();
    router.push(qs ? `/superadmin/ads?${qs}` : "/superadmin/ads");
  };

  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<AdFormState>(EMPTY_AD);
  const [initialForm, setInitialForm] = useState<AdFormState>(EMPTY_AD);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<AdDto | null>(null);

  const params = new URLSearchParams({ page: String(page), limit: "20" });
  if (activeFilter) params.set("active", activeFilter);
  if (businessFilter) params.set("businessType", businessFilter);

  const adsQuery = useQuery({
    queryKey: ["superadmin", "ads", activeFilter, businessFilter, page],
    enabled: hasPermission("ads:read"),
    queryFn: () =>
      authedFetch<{
        items: AdDto[];
        meta: { page: number; limit: number; total: number; totalPages: number };
      }>(`ads?${params.toString()}`),
  });

  const settingsQuery = useQuery({
    queryKey: ["superadmin", "settings"],
    enabled: hasPermission("settings:read"),
    queryFn: () => authedFetch<PlatformSettings>("settings"),
  });

  const adsEnabledGlobally = settingsQuery.data?.data.ads.enabled ?? true;

  const toggleMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      authedFetch<AdDto>(`ads/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ active }),
      }),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ["superadmin", "ads"] });
      showToast(vars.active ? "Ad turned on." : "Ad turned off.", "success");
    },
    onError: (err) => showToast(friendlyErrorMessage(err), "error"),
  });

  const saveMutation = useMutation({
    mutationFn: (payload: { id?: string; body: Record<string, unknown> }) =>
      payload.id
        ? authedFetch<AdDto>(`ads/${payload.id}`, {
            method: "PATCH",
            body: JSON.stringify(payload.body),
          })
        : authedFetch<AdDto>("ads", {
            method: "POST",
            body: JSON.stringify(payload.body),
          }),
    onSuccess: () => {
      setDialogOpen(false);
      queryClient.invalidateQueries({ queryKey: ["superadmin", "ads"] });
      showToast("Ad saved.", "success");
    },
    onError: (err) => {
      setFieldErrors(extractFieldErrors(err));
      setFormError(friendlyErrorMessage(err));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => authedFetch(`ads/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ["superadmin", "ads"] });
      showToast("Ad deleted.", "success");
    },
    onError: (err) => showToast(friendlyErrorMessage(err), "error"),
  });

  const openCreate = () => {
    setFieldErrors({});
    setFormError(null);
    setForm(EMPTY_AD);
    setInitialForm(EMPTY_AD);
    setDialogOpen(true);
  };

  const openEdit = (ad: AdDto) => {
    setFieldErrors({});
    setFormError(null);
    const next: AdFormState = {
      _id: ad._id,
      titleEn: ad.title.en ?? "",
      titleNe: ad.title.ne ?? "",
      imageUrl: ad.imageUrl,
      linkUrl: ad.linkUrl,
      advertiserBusinessType: ad.advertiserBusinessType,
      active: ad.active,
      startsAt: toDateInput(ad.startsAt),
      endsAt: toDateInput(ad.endsAt),
    };
    setForm(next);
    setInitialForm(next);
    setDialogOpen(true);
  };

  const adDirty = JSON.stringify(form) !== JSON.stringify(initialForm);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);

    if (form.startsAt && form.endsAt && form.endsAt < form.startsAt) {
      setFieldErrors({ endsAt: "End date must not precede start date." });
      return;
    }

    const title: Record<string, string> = { en: form.titleEn.trim() };
    if (form.titleNe.trim()) title.ne = form.titleNe.trim();

    saveMutation.mutate({
      id: form._id,
      body: {
        title,
        imageUrl: form.imageUrl.trim(),
        linkUrl: form.linkUrl.trim(),
        advertiserBusinessType: form.advertiserBusinessType,
        active: form.active,
        startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
        endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
      },
    });
  };

  const ads = adsQuery.data?.data?.items ?? [];
  const meta = adsQuery.data?.data?.meta ?? adsQuery.data?.meta;
  const hasActiveFilters = Boolean(activeFilter || businessFilter);

  const columns: DataTableColumn<AdDto>[] = [
    {
      key: "ad",
      header: "Ad",
      render: (ad) => (
        <div className="flex items-center gap-3">
          <img
            src={ad.imageUrl}
            alt={ad.title.en}
            className="h-10 w-16 shrink-0 rounded-lg object-cover"
          />
          <div className="min-w-0">
            <p className="truncate font-semibold text-foreground">{ad.title.en}</p>
            <p className="truncate text-xs text-muted-foreground">{ad.linkUrl}</p>
          </div>
        </div>
      ),
    },
    {
      key: "businessType",
      header: "Business type",
      render: (ad) => (
        <span className="text-muted-foreground">
          {formatBusinessType(ad.advertiserBusinessType)}
        </span>
      ),
    },
    {
      key: "schedule",
      header: "Schedule",
      render: (ad) => (
        <span className="text-xs text-muted-foreground">
          {ad.startsAt || ad.endsAt
            ? `${toDateInput(ad.startsAt) || "Now"} → ${toDateInput(ad.endsAt) || "Open"}`
            : "Always"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (ad) => (
        <div className="flex items-center gap-2">
          <Switch
            checked={ad.active}
            disabled={!canUpdate || toggleMutation.isPending}
            onChange={(active) => toggleMutation.mutate({ id: ad._id, active })}
            label={ad.active ? "On" : "Off"}
          />
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (ad) => (
        <RowActionsMenu
          menuLabel={`Actions for ${ad.title.en}`}
          overflowActions={
            canDelete
              ? [
                  {
                    label: "Delete",
                    destructive: true,
                    onClick: () => setDeleteTarget(ad),
                  },
                ]
              : []
          }
        >
          {canUpdate ? (
            <Button
              variant="secondary"
              onClick={() => openEdit(ad)}
              className="min-h-9 rounded-xl px-3 py-1.5 text-xs"
            >
              Edit
            </Button>
          ) : null}
        </RowActionsMenu>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ads"
        actions={
          canCreate ? (
            <Button onClick={openCreate} className="min-h-11 rounded-xl px-4 py-2 text-sm">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New ad</span>
            </Button>
          ) : undefined
        }
      />

      {!adsEnabledGlobally ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/40 bg-[var(--status-progress-bg)] px-4 py-3 text-sm text-[var(--status-progress-fg)]"
        >
          <span>
            Ads are turned off globally in Platform Settings. Shop pages will not show any ads.
          </span>
          <Link
            href="/superadmin/settings"
            className="font-semibold underline underline-offset-4 hover:opacity-80"
          >
            Open settings
          </Link>
        </div>
      ) : null}

      <FilterBar
        columns={2}
        hasActiveFilters={hasActiveFilters}
        onClear={() => router.push("/superadmin/ads")}
      >
        <Select
          label="Status"
          value={activeFilter}
          onChange={(e) => updateUrl({ active: e.target.value || null, page: 1 })}
          options={[
            { value: "", label: "All statuses" },
            { value: "true", label: "Active" },
            { value: "false", label: "Inactive" },
          ]}
        />
        <Select
          label="Advertiser business type"
          value={businessFilter}
          onChange={(e) => updateUrl({ businessType: e.target.value || null, page: 1 })}
          options={[
            { value: "", label: "All business types" },
            ...BUSINESS_TYPES.map((b) => ({ value: b, label: formatBusinessType(b) })),
          ]}
        />
      </FilterBar>

      <DataTable
        items={ads}
        getKey={(a) => a._id}
        columns={columns}
        isLoading={adsQuery.isLoading}
        isError={adsQuery.isError}
        onRetry={() => void adsQuery.refetch()}
        loadingLabel="Loading ads..."
        errorTitle="Could not load ads."
        emptyTitle="No ads found"
        emptyDescription="Create an ad or adjust your filters."
        page={meta?.page}
        totalPages={meta?.totalPages}
        onPageChange={(nextPage) => updateUrl({ page: nextPage })}
        renderMobileCard={(ad) => (
          <Card key={ad._id} className="space-y-3 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-3">
                <img
                  src={ad.imageUrl}
                  alt={ad.title.en}
                  className="h-10 w-16 shrink-0 rounded-lg object-cover"
                />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">{ad.title.en}</p>
                  <p className="truncate text-xs text-muted-foreground">{ad.linkUrl}</p>
                </div>
              </div>
              <Badge variant={ad.active ? "success" : "neutral"}>
                {ad.active ? "Active" : "Inactive"}
              </Badge>
            </div>
            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
              <span>{formatBusinessType(ad.advertiserBusinessType)}</span>
              <span>·</span>
              <span>
                {ad.startsAt || ad.endsAt
                  ? `${toDateInput(ad.startsAt) || "Now"} → ${toDateInput(ad.endsAt) || "Open"}`
                  : "Always"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">Show ad</span>
              <Switch
                checked={ad.active}
                disabled={!canUpdate || toggleMutation.isPending}
                onChange={(active) => toggleMutation.mutate({ id: ad._id, active })}
                label={ad.active ? "On" : "Off"}
              />
            </div>
            <RowActionsMenu
              menuLabel={`Actions for ${ad.title.en}`}
              overflowActions={
                canDelete
                  ? [
                      {
                        label: "Delete",
                        destructive: true,
                        onClick: () => setDeleteTarget(ad),
                      },
                    ]
                  : []
              }
            >
              {canUpdate ? (
                <Button
                  variant="secondary"
                  onClick={() => openEdit(ad)}
                  className="min-h-11 rounded-xl px-3 py-2 text-xs"
                >
                  Edit
                </Button>
              ) : null}
            </RowActionsMenu>
          </Card>
        )}
      />

      <FormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSubmit={handleSubmit}
        title={form._id ? "Edit ad" : "New ad"}
        error={formError}
        dirty={adDirty}
        isPending={saveMutation.isPending}
        submitLabel="Save ad"
      >
        <LocalizedField
          label="Title"
          required
          enValue={form.titleEn}
          neValue={form.titleNe}
          onEnChange={(titleEn) => setForm({ ...form, titleEn })}
          onNeChange={(titleNe) => setForm({ ...form, titleNe })}
          errorEn={fieldErrors["title.en"] ?? fieldErrors.title}
          errorNe={fieldErrors["title.ne"]}
        />
        <ImageUploadField
          label="Image URL"
          value={form.imageUrl}
          onChange={(url) => setForm({ ...form, imageUrl: url })}
          error={fieldErrors.imageUrl}
          previewAlt="Ad preview"
          previewClassName="aspect-[16/10] w-48"
        />
        <Input
          label="Link URL"
          type="url"
          required
          value={form.linkUrl}
          onChange={(e) => setForm({ ...form, linkUrl: e.target.value })}
          error={fieldErrors.linkUrl}
        />
        <Select
          label="Advertiser business type"
          value={form.advertiserBusinessType}
          onChange={(e) =>
            setForm({ ...form, advertiserBusinessType: e.target.value as BusinessType })
          }
          options={BUSINESS_TYPES.map((b) => ({ value: b, label: formatBusinessType(b) }))}
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Starts at (optional)"
            type="date"
            value={form.startsAt}
            onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
            error={fieldErrors.startsAt}
          />
          <Input
            label="Ends at (optional)"
            type="date"
            min={form.startsAt || undefined}
            value={form.endsAt}
            onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
            error={fieldErrors.endsAt}
          />
        </div>
        <Switch
          checked={form.active}
          onChange={(active) => setForm({ ...form, active })}
          label="Active"
        />
      </FormDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
        title="Delete ad"
        description={`Delete "${deleteTarget?.title.en}"?`}
        confirmLabel="Delete"
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}

export default function SuperadminAdsPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading ads..." fullScreen={false} />}>
      <SuperadminAdsContent />
    </Suspense>
  );
}
