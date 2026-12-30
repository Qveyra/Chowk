"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BUSINESS_TYPES, ShopStatus, TemplateType } from "@chowk/shared";
import { Badge, type BadgeVariant } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { EmptyState } from "../../../components/ui/empty-state";
import { Input } from "../../../components/ui/input";
import { PageLoader } from "../../../components/ui/page-loader";
import { Pagination } from "../../../components/ui/pagination";
import { Select } from "../../../components/ui/select";
import { Spinner } from "../../../components/ui/spinner";
import { Table } from "../../../components/ui/table";
import type { ShopRecord } from "../../../lib/admin-types";
import { useAuth } from "../../../lib/auth-context";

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

  const rawStatus = searchParams.get("status") ?? "";
  const status = VALID_STATUSES.has(rawStatus) ? rawStatus : "";

  const rawTemplate = searchParams.get("templateType") ?? "";
  const templateType = VALID_TEMPLATES.has(rawTemplate) ? rawTemplate : "";

  const rawBusiness = searchParams.get("businessType") ?? "";
  const businessType = VALID_BUSINESS_TYPES.has(rawBusiness) ? rawBusiness : "";

  const urlQ = searchParams.get("q") ?? "";
  const page = parsePositiveInt(searchParams.get("page"), 1);

  const [qInput, setQInput] = useState(urlQ);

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

  const shops = shopsQuery.data?.data ?? [];
  const meta = shopsQuery.data?.meta;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Shops</h1>
          <p className="text-sm text-muted-foreground">Search, filter, and manage all shops.</p>
        </div>
        {hasPermission("shops:create") ? (
          <Link href="/superadmin/shops/new">
            <Button>New shop</Button>
          </Link>
        ) : null}
      </div>

      <Card>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
              ...Object.values(ShopStatus).map((s) => ({ value: s, label: s })),
            ]}
          />
          <Select
            label="Template"
            value={templateType}
            onChange={(e) => updateUrl({ templateType: e.target.value || null, page: 1 })}
            options={[
              { value: "", label: "All templates" },
              ...Object.values(TemplateType).map((t) => ({ value: t, label: t })),
            ]}
          />
          <Select
            label="Business type"
            value={businessType}
            onChange={(e) => updateUrl({ businessType: e.target.value || null, page: 1 })}
            options={[
              { value: "", label: "All business types" },
              ...BUSINESS_TYPES.map((b) => ({ value: b, label: b })),
            ]}
          />
        </div>
      </Card>

      {shopsQuery.isLoading ? (
        <Spinner label="Loading shops..." />
      ) : shops.length === 0 ? (
        <EmptyState
          title="No shops found"
          description="Try adjusting your filters or create a new shop."
        />
      ) : (
        <>
          <Table>
            <thead>
              <tr className="border-b border-border bg-muted text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-3">Shop</th>
                <th className="px-4 py-3">Template</th>
                <th className="px-4 py-3">Business</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shops.map((shop) => (
                <tr key={shop._id} className="hover:bg-muted/50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-foreground">{shop.name.en}</p>
                    <p className="text-xs text-muted-foreground">/{shop.slug}</p>
                  </td>
                  <td className="px-4 py-3 font-medium">{shop.templateType}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {(shop.businessTypes?.length ? shop.businessTypes : [shop.businessType]).join(
                      ", ",
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={STATUS_BADGE[shop.status]}>{shop.status}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <a
                        href={`/${shop.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-11 items-center rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted"
                      >
                        View site
                      </a>
                      <Link href={`/superadmin/shops/${shop._id}`}>
                        <Button variant="secondary" className="text-xs">
                          Manage
                        </Button>
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>

          {meta ? (
            <Pagination
              page={meta.page}
              totalPages={meta.totalPages}
              onPageChange={(nextPage) => updateUrl({ page: nextPage })}
            />
          ) : null}
        </>
      )}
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
