"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  Megaphone,
  Plus,
  RefreshCw,
  Settings,
  Store,
  UserCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { UserDto } from "@chowk/shared";
import { Badge, type BadgeVariant } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { EmptyState } from "../../components/ui/empty-state";
import { Skeleton } from "../../components/ui/skeleton";
import { Table } from "../../components/ui/table";
import type { ShopRecord } from "../../lib/admin-types";
import { useAuth } from "../../lib/auth-context";

const SHOP_STATUS_BADGE: Record<ShopRecord["status"], BadgeVariant> = {
  ACTIVE: "success",
  DRAFT: "warning",
  SUSPENDED: "danger",
};

interface StatCardProps {
  label: string;
  context: string;
  href: string;
  icon: LucideIcon;
  isLoading: boolean;
  isError: boolean;
  total: number | undefined;
  onRetry: () => void;
  highlight?: boolean;
}

function StatCard({
  label,
  context,
  href,
  icon: Icon,
  isLoading,
  isError,
  total,
  onRetry,
  highlight = false,
}: StatCardProps) {
  if (isError) {
    return (
      <Card className="flex flex-col justify-between gap-3 p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-muted-foreground">{label}</span>
          <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <p className="text-xs text-destructive">Failed to load count.</p>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      </Card>
    );
  }

  return (
    <Link
      href={href}
      className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Card
        className={`flex h-full flex-col justify-between gap-3 p-5 transition-colors duration-150 hover:border-primary/50 motion-reduce:transition-none ${
          highlight ? "border-warning bg-accent-surface/30" : ""
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-muted-foreground">{label}</span>
          <span
            className={`inline-flex h-8 w-8 items-center justify-center rounded-xl ${
              highlight
                ? "bg-[var(--status-progress-bg)] text-[var(--status-progress-fg)]"
                : "bg-accent-surface text-primary-text"
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>

        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-8 w-16 rounded-lg" />
            <Skeleton className="h-4 w-28 rounded-md" />
          </div>
        ) : (
          <div className="space-y-1">
            <p className="font-heading text-3xl font-bold tracking-tight text-foreground">
              {total ?? 0}
            </p>
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>{context}</span>
              <ArrowUpRight
                className="h-3.5 w-3.5 shrink-0 opacity-60 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100 motion-reduce:transition-none"
                aria-hidden="true"
              />
            </div>
          </div>
        )}
      </Card>
    </Link>
  );
}

export default function SuperadminDashboardPage() {
  const { authedFetch, hasPermission } = useAuth();

  const canReadShops = hasPermission("shops:read");
  const canCreateShops = hasPermission("shops:create");
  const canReadUsers = hasPermission("users:read");
  const canReadAds = hasPermission("ads:read");
  const canReadSettings = hasPermission("settings:read");

  const totalShopsQuery = useQuery({
    queryKey: ["superadmin", "shops", "total"],
    enabled: canReadShops,
    queryFn: () => authedFetch<ShopRecord[]>("shops?limit=1"),
  });

  const activeShopsQuery = useQuery({
    queryKey: ["superadmin", "shops", "active"],
    enabled: canReadShops,
    queryFn: () => authedFetch<ShopRecord[]>("shops?status=ACTIVE&limit=1"),
  });

  const draftShopsQuery = useQuery({
    queryKey: ["superadmin", "shops", "draft"],
    enabled: canReadShops,
    queryFn: () => authedFetch<ShopRecord[]>("shops?status=DRAFT&limit=1"),
  });

  const suspendedShopsQuery = useQuery({
    queryKey: ["superadmin", "shops", "suspended"],
    enabled: canReadShops,
    queryFn: () => authedFetch<ShopRecord[]>("shops?status=SUSPENDED&limit=1"),
  });

  const pendingUsersQuery = useQuery({
    queryKey: ["superadmin", "users", "pending"],
    enabled: canReadUsers,
    queryFn: () => authedFetch<UserDto[]>("users?status=PENDING&limit=1"),
  });

  const activeAdsQuery = useQuery({
    queryKey: ["superadmin", "ads", "active"],
    enabled: canReadAds,
    queryFn: () => authedFetch<unknown[]>("ads?active=true&limit=1"),
  });

  const recentShopsQuery = useQuery({
    queryKey: ["superadmin", "shops", "recent"],
    enabled: canReadShops,
    queryFn: () => authedFetch<ShopRecord[]>("shops?limit=5"),
  });

  const pendingCount = pendingUsersQuery.data?.meta?.total ?? 0;
  const draftCount = draftShopsQuery.data?.meta?.total ?? 0;
  const suspendedCount = suspendedShopsQuery.data?.meta?.total ?? 0;
  const recentShops = recentShopsQuery.data?.data ?? [];

  const hasQuickActions = canCreateShops || canReadUsers || canReadAds || canReadSettings;

  const attentionItems = [
    ...(canReadUsers
      ? [
          {
            key: "pending-users",
            label: "Pending user approvals",
            description: "Accounts waiting for administrator review.",
            count: pendingCount,
            href: "/superadmin/users?tab=pending",
            isLoading: pendingUsersQuery.isLoading,
            isError: pendingUsersQuery.isError,
            onRetry: () => void pendingUsersQuery.refetch(),
          },
        ]
      : []),
    ...(canReadShops
      ? [
          {
            key: "draft-shops",
            label: "Draft shops",
            description: "Shops not yet published as active.",
            count: draftCount,
            href: "/superadmin/shops?status=DRAFT",
            isLoading: draftShopsQuery.isLoading,
            isError: draftShopsQuery.isError,
            onRetry: () => void draftShopsQuery.refetch(),
          },
          {
            key: "suspended-shops",
            label: "Suspended shops",
            description: "Shops currently suspended from public view.",
            count: suspendedCount,
            href: "/superadmin/shops?status=SUSPENDED",
            isLoading: suspendedShopsQuery.isLoading,
            isError: suspendedShopsQuery.isError,
            onRetry: () => void suspendedShopsQuery.refetch(),
          },
        ]
      : []),
  ];

  const attentionLoading = attentionItems.some((item) => item.isLoading);
  const attentionErrors = attentionItems.filter((item) => item.isError);
  const attentionActive = attentionItems.filter(
    (item) => !item.isLoading && !item.isError && item.count > 0,
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-bold text-foreground">Superadmin Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Platform status, recent shops, and items needing review.
          </p>
        </div>

        {canCreateShops ? (
          <Link href="/superadmin/shops/new">
            <Button className="min-h-11 rounded-xl px-4 py-2 text-sm">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New shop</span>
            </Button>
          </Link>
        ) : null}
      </div>

      {/* Stat Cards */}
      {canReadShops || canReadUsers || canReadAds ? (
        <section
          aria-label="Platform statistics"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {canReadShops ? (
            <>
              <StatCard
                label="Total shops"
                context="All non-deleted shops"
                href="/superadmin/shops"
                icon={Store}
                isLoading={totalShopsQuery.isLoading}
                isError={totalShopsQuery.isError}
                total={totalShopsQuery.data?.meta?.total}
                onRetry={() => void totalShopsQuery.refetch()}
              />
              <StatCard
                label="Active shops"
                context="Live public storefronts"
                href="/superadmin/shops?status=ACTIVE"
                icon={CheckCircle2}
                isLoading={activeShopsQuery.isLoading}
                isError={activeShopsQuery.isError}
                total={activeShopsQuery.data?.meta?.total}
                onRetry={() => void activeShopsQuery.refetch()}
              />
            </>
          ) : null}

          {canReadUsers ? (
            <StatCard
              label="Pending users"
              context={pendingCount > 0 ? "Needs approval" : "No pending requests"}
              href="/superadmin/users?tab=pending"
              icon={Users}
              isLoading={pendingUsersQuery.isLoading}
              isError={pendingUsersQuery.isError}
              total={pendingUsersQuery.data?.meta?.total}
              onRetry={() => void pendingUsersQuery.refetch()}
              highlight={
                !pendingUsersQuery.isLoading && !pendingUsersQuery.isError && pendingCount > 0
              }
            />
          ) : null}

          {canReadAds ? (
            <StatCard
              label="Active ads"
              context="Currently enabled campaigns"
              href="/superadmin/ads"
              icon={Megaphone}
              isLoading={activeAdsQuery.isLoading}
              isError={activeAdsQuery.isError}
              total={activeAdsQuery.data?.meta?.total}
              onRetry={() => void activeAdsQuery.refetch()}
            />
          ) : null}
        </section>
      ) : null}

      {/* Main grid: Recent shops + Needs attention & Quick actions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent shops table */}
        {canReadShops ? (
          <section aria-label="Recent shops" className="space-y-3 lg:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-lg font-semibold text-foreground">Recent shops</h2>
              <Link
                href="/superadmin/shops"
                className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-medium text-primary-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>View all</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {recentShopsQuery.isLoading ? (
              <Card className="space-y-3 p-4">
                <Skeleton className="h-10 w-full rounded-lg" />
                <Skeleton className="h-12 w-full rounded-lg" />
                <Skeleton className="h-12 w-full rounded-lg" />
                <Skeleton className="h-12 w-full rounded-lg" />
              </Card>
            ) : recentShopsQuery.isError ? (
              <Card className="flex flex-col items-start gap-3 p-6">
                <p className="text-sm font-medium text-destructive">Could not load recent shops.</p>
                <Button
                  variant="secondary"
                  className="min-h-11 rounded-xl px-4 py-2 text-sm"
                  onClick={() => void recentShopsQuery.refetch()}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>Retry</span>
                </Button>
              </Card>
            ) : recentShops.length === 0 ? (
              <EmptyState
                title="No shops yet"
                description="Create your first shop to get started."
                action={
                  canCreateShops ? (
                    <Link href="/superadmin/shops/new">
                      <Button className="min-h-11 rounded-xl px-4 py-2 text-sm">New shop</Button>
                    </Link>
                  ) : undefined
                }
              />
            ) : (
              <>
                <div className="space-y-3 md:hidden">
                  {recentShops.map((shop) => (
                    <Card key={shop._id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground">{shop.name.en}</p>
                          <p className="text-xs text-muted-foreground">/{shop.slug}</p>
                        </div>
                        <Badge variant={SHOP_STATUS_BADGE[shop.status]}>{shop.status}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Created {new Date(shop.createdAt).toLocaleDateString()}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {shop.status === "ACTIVE" ? (
                          <a
                            href={`/${shop.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-semibold text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                          >
                            <span>Site</span>
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        ) : null}
                        <Link
                          href={`/superadmin/shops/${shop._id}`}
                          className="inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                        >
                          Manage
                        </Link>
                      </div>
                    </Card>
                  ))}
                </div>

                <div className="hidden md:block">
                  <Table>
                    <thead>
                      <tr className="border-b border-border bg-muted/60 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        <th className="px-4 py-3">Shop</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Created</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {recentShops.map((shop) => (
                        <tr
                          key={shop._id}
                          className="transition-colors duration-150 hover:bg-muted/40 motion-reduce:transition-none"
                        >
                          <td className="px-4 py-3">
                            <p className="font-semibold text-foreground">{shop.name.en}</p>
                            <p className="text-xs text-muted-foreground">/{shop.slug}</p>
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant={SHOP_STATUS_BADGE[shop.status]}>{shop.status}</Badge>
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">
                            {new Date(shop.createdAt).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex justify-end gap-2">
                              {shop.status === "ACTIVE" ? (
                                <a
                                  href={`/${shop.slug}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-semibold text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                                >
                                  <span>Site</span>
                                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                </a>
                              ) : null}
                              <Link
                                href={`/superadmin/shops/${shop._id}`}
                                className="inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                              >
                                Manage
                              </Link>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              </>
            )}
          </section>
        ) : null}

        {/* Right column: Needs attention + Quick actions */}
        <div className="space-y-6">
          {attentionItems.length > 0 ? (
            <section aria-label="Needs attention" className="space-y-3">
              <h2 className="font-heading text-lg font-semibold text-foreground">
                Needs attention
              </h2>

              <Card className="space-y-3 p-4">
                {attentionLoading ? (
                  <div className="space-y-2">
                    <Skeleton className="h-14 w-full rounded-xl" />
                    <Skeleton className="h-14 w-full rounded-xl" />
                  </div>
                ) : null}

                {attentionErrors.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border p-3"
                  >
                    <p className="text-xs text-destructive">
                      Failed to load {item.label.toLowerCase()}.
                    </p>
                    <button
                      type="button"
                      onClick={item.onRetry}
                      className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg border border-border px-3 text-xs font-semibold text-foreground hover:bg-muted"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Retry</span>
                    </button>
                  </div>
                ))}

                {!attentionLoading &&
                attentionErrors.length === 0 &&
                attentionActive.length === 0 ? (
                  <div className="flex items-center gap-3 rounded-xl bg-muted/50 p-3">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-success" aria-hidden="true" />
                    <p className="text-sm text-muted-foreground">
                      All clear — nothing needs attention right now.
                    </p>
                  </div>
                ) : null}

                {attentionActive.map((item) => (
                  <Link
                    key={item.key}
                    href={item.href}
                    className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-border p-3 transition-colors duration-150 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">{item.label}</p>
                        <p className="text-xs text-muted-foreground">{item.description}</p>
                      </div>
                    </div>
                    <Badge variant="warning">{item.count}</Badge>
                  </Link>
                ))}
              </Card>
            </section>
          ) : null}

          {hasQuickActions ? (
            <section aria-label="Quick actions" className="space-y-3">
              <h2 className="font-heading text-lg font-semibold text-foreground">Quick actions</h2>
              <Card className="grid grid-cols-1 gap-2 p-4">
                {canCreateShops ? (
                  <Link
                    href="/superadmin/shops/new"
                    className="inline-flex min-h-11 items-center justify-between rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                  >
                    <span className="flex items-center gap-2.5">
                      <Plus className="h-4 w-4 text-primary-text" aria-hidden="true" />
                      <span>Create new shop</span>
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  </Link>
                ) : null}
                {canReadUsers ? (
                  <Link
                    href="/superadmin/users?tab=pending"
                    className="inline-flex min-h-11 items-center justify-between rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                  >
                    <span className="flex items-center gap-2.5">
                      <UserCheck className="h-4 w-4 text-primary-text" aria-hidden="true" />
                      <span>Review pending users</span>
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  </Link>
                ) : null}
                {canReadAds ? (
                  <Link
                    href="/superadmin/ads"
                    className="inline-flex min-h-11 items-center justify-between rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                  >
                    <span className="flex items-center gap-2.5">
                      <Megaphone className="h-4 w-4 text-primary-text" aria-hidden="true" />
                      <span>Manage ads</span>
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  </Link>
                ) : null}
                {canReadSettings ? (
                  <Link
                    href="/superadmin/settings"
                    className="inline-flex min-h-11 items-center justify-between rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                  >
                    <span className="flex items-center gap-2.5">
                      <Settings className="h-4 w-4 text-primary-text" aria-hidden="true" />
                      <span>Platform settings</span>
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  </Link>
                ) : null}
              </Card>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
