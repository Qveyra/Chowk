"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import {
  SYSTEM_ROLE_SLUGS,
  UserStatus,
  type PermissionDto,
  type RoleDto,
  type UserDto,
} from "@chowk/shared";
import { Badge, type BadgeVariant } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { DataTable, type DataTableColumn } from "../../../components/ui/data-table";
import { ConfirmDialog, FormDialog } from "../../../components/ui/dialog";
import { FilterBar } from "../../../components/ui/filter-bar";
import { Input } from "../../../components/ui/input";
import { PageHeader } from "../../../components/ui/page-header";
import { PageLoader } from "../../../components/ui/page-loader";
import { RowActionsMenu } from "../../../components/ui/row-actions-menu";
import { SearchableSelect } from "../../../components/ui/searchable-select";
import { Select } from "../../../components/ui/select";
import { Tabs } from "../../../components/ui/tabs";
import { Textarea } from "../../../components/ui/textarea";
import { useToast } from "../../../components/ui/toast";
import {
  formatPermissionGroup,
  formatPermissionLabel,
  formatUserStatus,
} from "../../../lib/admin-formatters";
import type { ShopRecord } from "../../../lib/admin-types";
import { useAuth } from "../../../lib/auth-context";
import { extractFieldErrors, friendlyErrorMessage } from "../../../lib/error-helpers";

const STATUS_BADGE: Record<`${UserStatus}`, BadgeVariant> = {
  ACTIVE: "success",
  PENDING: "warning",
  DISABLED: "danger",
};

const VALID_USER_STATUSES = new Set<string>(Object.values(UserStatus));
const VALID_TABS = new Set<string>(["all", "pending"]);

function parsePositiveInt(raw: string | null, fallback = 1): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : fallback;
}

function SuperadminUsersContent() {
  const { user: currentUser, authedFetch, hasPermission } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const canCreate = hasPermission("users:create");
  const canUpdate = hasPermission("users:update");
  const canDelete = hasPermission("users:delete");
  const canApprove = hasPermission("users:approve");
  const canAssignRoles = hasPermission("users:assign-roles");
  const canAssignPerms = hasPermission("users:assign-permissions");

  const rawTab = searchParams.get("tab") ?? "all";
  const tab = VALID_TABS.has(rawTab) ? rawTab : "all";

  const rawStatus = searchParams.get("status") ?? "";
  const statusFilter = VALID_USER_STATUSES.has(rawStatus) ? rawStatus : "";

  const roleFilter = searchParams.get("role") ?? "";
  const shopFilter = searchParams.get("shopId") ?? "";
  const page = parsePositiveInt(searchParams.get("page"), 1);

  const updateUrl = (updates: Record<string, string | number | null>) => {
    const next = new URLSearchParams();
    const merged: Record<string, string> = {
      tab,
      status: statusFilter,
      role: roleFilter,
      shopId: shopFilter,
      page: String(page),
    };
    for (const [k, v] of Object.entries(updates)) {
      if (
        v === null ||
        v === "" ||
        (k === "tab" && v === "all") ||
        (k === "page" && Number(v) <= 1)
      ) {
        delete merged[k];
      } else {
        merged[k] = String(v);
      }
    }
    for (const [k, v] of Object.entries(merged)) {
      if (v && !(k === "tab" && v === "all") && !(k === "page" && v === "1")) {
        next.set(k, v);
      }
    }
    const qs = next.toString();
    router.push(qs ? `/superadmin/users?${qs}` : "/superadmin/users");
  };

  // Create user dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [cName, setCName] = useState("");
  const [cEmail, setCEmail] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cPassword, setCPassword] = useState("");
  const [cShopId, setCShopId] = useState("");
  const [cRoleIds, setCRoleIds] = useState<string[]>([]);
  const [cErrors, setCErrors] = useState<Record<string, string>>({});

  // Edit user dialog
  const [editUser, setEditUser] = useState<UserDto | null>(null);
  const [eName, setEName] = useState("");
  const [ePhone, setEPhone] = useState("");
  const [eStatus, setEStatus] = useState<`${UserStatus}`>("ACTIVE");
  const [eRoleIds, setERoleIds] = useState<string[]>([]);
  const [eGrant, setEGrant] = useState<string[]>([]);
  const [eDeny, setEDeny] = useState<string[]>([]);
  const [eErrors, setEErrors] = useState<Record<string, string>>({});

  // Approve / Reject / Delete
  const [approveUser, setApproveUser] = useState<UserDto | null>(null);
  const [approveShopId, setApproveShopId] = useState("");
  const [approveRoleId, setApproveRoleId] = useState("");

  const [rejectUser, setRejectUser] = useState<UserDto | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const [deleteUser, setDeleteUser] = useState<UserDto | null>(null);

  const effectiveStatus = tab === "pending" ? "PENDING" : statusFilter;
  const params = new URLSearchParams({ page: String(page), limit: "20" });
  if (effectiveStatus) params.set("status", effectiveStatus);
  if (roleFilter) params.set("role", roleFilter);
  if (shopFilter) params.set("shopId", shopFilter);

  const usersQuery = useQuery({
    queryKey: ["superadmin", "users", tab, statusFilter, roleFilter, shopFilter, page],
    enabled: hasPermission("users:read"),
    queryFn: () => authedFetch<UserDto[]>(`users?${params.toString()}`),
  });

  const rolesQuery = useQuery({
    queryKey: ["superadmin", "roles"],
    enabled: hasPermission("roles:read"),
    queryFn: () => authedFetch<RoleDto[]>("roles"),
  });

  const [shopSearch, setShopSearch] = useState("");
  const [debouncedShopSearch, setDebouncedShopSearch] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedShopSearch(shopSearch.trim()), 250);
    return () => clearTimeout(t);
  }, [shopSearch]);

  const shopsQuery = useQuery({
    queryKey: ["superadmin", "shops", "for-users", debouncedShopSearch],
    enabled: hasPermission("shops:read"),
    queryFn: () => {
      const sp = new URLSearchParams({ limit: "20" });
      if (debouncedShopSearch) sp.set("q", debouncedShopSearch);
      return authedFetch<ShopRecord[]>(`shops?${sp.toString()}`);
    },
  });

  const permissionsQuery = useQuery({
    queryKey: ["permissions"],
    queryFn: () => authedFetch<PermissionDto[]>("permissions"),
  });

  const roles = useMemo(() => rolesQuery.data?.data ?? [], [rolesQuery.data]);
  const shops = useMemo(() => shopsQuery.data?.data ?? [], [shopsQuery.data]);
  const allPermissions = useMemo(() => permissionsQuery.data?.data ?? [], [permissionsQuery.data]);

  const roleMap = useMemo(() => {
    const m = new Map<string, RoleDto>();
    for (const r of roles) m.set(r.id, r);
    return m;
  }, [roles]);

  const shopMap = useMemo(() => {
    const m = new Map<string, ShopRecord>();
    for (const s of shops) m.set(s._id, s);
    return m;
  }, [shops]);

  const invalidateUsers = () => {
    queryClient.invalidateQueries({ queryKey: ["superadmin", "users"] });
  };

  const createMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      authedFetch<UserDto>("users", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => {
      setCreateOpen(false);
      invalidateUsers();
      showToast("User created.", "success");
    },
    onError: (err) => {
      setCErrors(extractFieldErrors(err));
      showToast(friendlyErrorMessage(err), "error");
    },
  });

  const editMutation = useMutation({
    mutationFn: async () => {
      if (!editUser) return;
      if (canUpdate) {
        await authedFetch(`users/${editUser.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: eName.trim(),
            phone: ePhone.trim() || null,
            ...(editUser.status !== "PENDING" ? { status: eStatus } : {}),
          }),
        });
      }
      if (canAssignRoles) {
        await authedFetch(`users/${editUser.id}/roles`, {
          method: "PUT",
          body: JSON.stringify({ roleIds: eRoleIds }),
        });
      }
      if (canAssignPerms) {
        await authedFetch(`users/${editUser.id}/permissions`, {
          method: "PUT",
          body: JSON.stringify({ grant: eGrant, deny: eDeny }),
        });
      }
    },
    onSuccess: () => {
      setEditUser(null);
      invalidateUsers();
      showToast("User updated.", "success");
    },
    onError: (err) => {
      setEErrors(extractFieldErrors(err));
      showToast(friendlyErrorMessage(err), "error");
    },
  });

  const approveMutation = useMutation({
    mutationFn: () => {
      if (!approveUser) throw new Error("No user selected");
      return authedFetch<UserDto>(`users/${approveUser.id}/approve`, {
        method: "POST",
        body: JSON.stringify({ shopId: approveShopId, roleIds: [approveRoleId] }),
      });
    },
    onSuccess: () => {
      setApproveUser(null);
      invalidateUsers();
      showToast("User approved.", "success");
    },
    onError: (err) => showToast(friendlyErrorMessage(err), "error"),
  });

  const rejectMutation = useMutation({
    mutationFn: () => {
      if (!rejectUser) throw new Error("No user selected");
      return authedFetch(`users/${rejectUser.id}/reject`, {
        method: "POST",
        body: JSON.stringify({ ...(rejectReason.trim() ? { reason: rejectReason.trim() } : {}) }),
      });
    },
    onSuccess: () => {
      setRejectUser(null);
      setRejectReason("");
      invalidateUsers();
      showToast("Registration rejected.", "success");
    },
    onError: (err) => showToast(friendlyErrorMessage(err), "error"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => authedFetch(`users/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      setDeleteUser(null);
      invalidateUsers();
      showToast("User deleted.", "success");
    },
    onError: (err) => showToast(friendlyErrorMessage(err), "error"),
  });

  const openApprove = (user: UserDto) => {
    const defaultShopAdmin = roles.find((r) => r.slug === "shop_admin");
    setApproveUser(user);
    setApproveShopId(shops[0]?._id ?? "");
    setApproveRoleId(defaultShopAdmin?.id ?? roles.find((r) => r.scope === "SHOP")?.id ?? "");
  };

  const openEdit = (user: UserDto) => {
    setEErrors({});
    setEditUser(user);
    setEName(user.name);
    setEPhone(user.phone ?? "");
    setEStatus(user.status);
    setERoleIds(user.roleIds);
    setEGrant(user.grantedPermissions);
    setEDeny(user.deniedPermissions);
  };

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    setCErrors({});
    createMutation.mutate({
      name: cName.trim(),
      email: cEmail.trim(),
      password: cPassword,
      ...(cPhone.trim() ? { phone: cPhone.trim() } : {}),
      shopId: cShopId || null,
      roleIds: cRoleIds,
    });
  };

  const createDirty = Boolean(
    cName.trim() || cEmail.trim() || cPhone.trim() || cPassword || cShopId || cRoleIds.length > 0,
  );
  const editDirty = Boolean(
    editUser &&
    (eName !== editUser.name ||
      ePhone !== (editUser.phone ?? "") ||
      eStatus !== editUser.status ||
      JSON.stringify(eRoleIds) !== JSON.stringify(editUser.roleIds) ||
      JSON.stringify(eGrant) !== JSON.stringify(editUser.grantedPermissions) ||
      JSON.stringify(eDeny) !== JSON.stringify(editUser.deniedPermissions)),
  );

  const users = usersQuery.data?.data ?? [];
  const meta = usersQuery.data?.meta;

  const editScope = editUser?.shopId ? "SHOP" : "PLATFORM";
  const scopedRolesForEdit = roles.filter((r) => r.scope === editScope);
  const scopedPermsForEdit = allPermissions.filter(
    (p) => p.scope === "BOTH" || p.scope === editScope,
  );

  const groupedPermsForEdit = useMemo(() => {
    const groups = new Map<string, PermissionDto[]>();
    for (const perm of scopedPermsForEdit) {
      const resource = perm.key.split(":")[0] ?? "other";
      const list = groups.get(resource);
      if (list) list.push(perm);
      else groups.set(resource, [perm]);
    }
    return [...groups.entries()];
  }, [scopedPermsForEdit]);

  const createScope = cShopId ? "SHOP" : "PLATFORM";
  const scopedRolesForCreate = roles.filter((r) => r.scope === createScope);

  const superadminRoleIds = useMemo(() => {
    const ids = new Set<string>();
    for (const r of roles) {
      if (r.slug === SYSTEM_ROLE_SLUGS.SUPERADMIN || r.permissions.includes("*")) {
        ids.add(r.id);
      }
    }
    return ids;
  }, [roles]);

  const activeSuperadminCount = useMemo(
    () =>
      users.filter(
        (u) =>
          u.status === "ACTIVE" &&
          u.shopId === null &&
          (u.roleIds.some((id) => superadminRoleIds.has(id)) || u.grantedPermissions.includes("*")),
      ).length,
    [superadminRoleIds, users],
  );

  const canDeleteUser = (target: UserDto) => {
    if (!canDelete) return false;
    if (currentUser && target.id === currentUser.id) return false;
    const isSuperadmin =
      target.status === "ACTIVE" &&
      target.shopId === null &&
      (target.roleIds.some((id) => superadminRoleIds.has(id)) ||
        target.grantedPermissions.includes("*"));
    if (isSuperadmin && activeSuperadminCount <= 1) return false;
    return true;
  };

  const hasActiveFilters = Boolean(statusFilter || roleFilter || shopFilter);

  const userColumns: DataTableColumn<UserDto>[] = [
    {
      key: "user",
      header: "User",
      render: (user) => (
        <div>
          <p className="font-semibold text-foreground">{user.name}</p>
          <p className="text-xs text-muted-foreground">
            {user.email}
            {user.phone ? ` · ${user.phone}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "shop",
      header: "Shop",
      render: (user) => {
        const shop = user.shopId ? shopMap.get(user.shopId) : null;
        return (
          <span className="text-muted-foreground">
            {shop ? shop.name.en : user.shopId ? user.shopId : "Platform"}
          </span>
        );
      },
    },
    {
      key: "roles",
      header: "Roles",
      render: (user) => (
        <span className="text-xs text-muted-foreground">
          {user.roleIds.length > 0
            ? user.roleIds.map((id) => roleMap.get(id)?.name ?? id).join(", ")
            : "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (user) => (
        <Badge variant={STATUS_BADGE[user.status]}>{formatUserStatus(user.status)}</Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (user) => (
        <RowActionsMenu
          menuLabel={`Actions for ${user.name}`}
          overflowActions={
            canDeleteUser(user)
              ? [
                  {
                    label: "Delete",
                    destructive: true,
                    onClick: () => setDeleteUser(user),
                  },
                ]
              : []
          }
        >
          {user.status === "PENDING" && canApprove ? (
            <>
              <Button
                onClick={() => openApprove(user)}
                className="min-h-9 rounded-xl px-3 py-1.5 text-xs"
              >
                Approve
              </Button>
              <Button
                variant="danger"
                onClick={() => setRejectUser(user)}
                className="min-h-9 rounded-xl px-3 py-1.5 text-xs"
              >
                Reject
              </Button>
            </>
          ) : null}
          {canUpdate || canAssignRoles || canAssignPerms ? (
            <Button
              variant="secondary"
              onClick={() => openEdit(user)}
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
        title="Users"
        actions={
          canCreate ? (
            <Button
              onClick={() => {
                setCErrors({});
                setCName("");
                setCEmail("");
                setCPhone("");
                setCPassword("");
                setCShopId("");
                setCRoleIds([]);
                setCreateOpen(true);
              }}
              className="min-h-11 rounded-xl px-4 py-2 text-sm"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New user</span>
            </Button>
          ) : undefined
        }
      />

      <Tabs
        tabs={[
          { id: "all", label: "All" },
          { id: "pending", label: "Pending" },
        ]}
        activeTab={tab}
        onChange={(next) =>
          updateUrl({ tab: next, status: next === "pending" ? null : statusFilter, page: 1 })
        }
      />

      <FilterBar
        columns={3}
        hasActiveFilters={hasActiveFilters}
        onClear={() => updateUrl({ status: null, role: null, shopId: null, page: 1 })}
      >
        {tab === "all" ? (
          <Select
            label="Status"
            value={statusFilter}
            onChange={(e) => updateUrl({ status: e.target.value || null, page: 1 })}
            options={[
              { value: "", label: "All statuses" },
              ...Object.values(UserStatus).map((s) => ({
                value: s,
                label: formatUserStatus(s),
              })),
            ]}
          />
        ) : null}
        <Select
          label="Role"
          value={roleFilter}
          onChange={(e) => updateUrl({ role: e.target.value || null, page: 1 })}
          options={[
            { value: "", label: "All roles" },
            ...roles.map((r) => ({ value: r.id, label: r.name })),
          ]}
        />
        <SearchableSelect
          label="Shop"
          value={shopFilter}
          onChange={(nextShop) => updateUrl({ shopId: nextShop || null, page: 1 })}
          searchQuery={shopSearch}
          onSearchChange={setShopSearch}
          isLoading={shopsQuery.isFetching}
          searchPlaceholder="Search shops..."
          options={[
            { value: "", label: "All shops" },
            ...shops.map((s) => ({ value: s._id, label: s.name.en })),
          ]}
        />
      </FilterBar>

      <DataTable
        items={users}
        getKey={(u) => u.id}
        columns={userColumns}
        isLoading={usersQuery.isLoading}
        isError={usersQuery.isError}
        onRetry={() => void usersQuery.refetch()}
        loadingLabel="Loading users..."
        errorTitle="Could not load users."
        emptyTitle="No users found"
        emptyDescription="Try adjusting your filters or create a user."
        page={meta?.page}
        totalPages={meta?.totalPages}
        onPageChange={(nextPage) => updateUrl({ page: nextPage })}
        renderMobileCard={(user) => {
          const shop = user.shopId ? shopMap.get(user.shopId) : null;
          return (
            <Card key={user.id} className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">{user.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {user.email}
                    {user.phone ? ` · ${user.phone}` : ""}
                  </p>
                </div>
                <Badge variant={STATUS_BADGE[user.status]}>{formatUserStatus(user.status)}</Badge>
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                <span>{shop ? shop.name.en : user.shopId ? user.shopId : "Platform"}</span>
                {user.roleIds.length > 0 ? (
                  <>
                    <span>·</span>
                    <span>{user.roleIds.map((id) => roleMap.get(id)?.name ?? id).join(", ")}</span>
                  </>
                ) : null}
              </div>
              <RowActionsMenu
                menuLabel={`Actions for ${user.name}`}
                overflowActions={
                  canDeleteUser(user)
                    ? [
                        {
                          label: "Delete",
                          destructive: true,
                          onClick: () => setDeleteUser(user),
                        },
                      ]
                    : []
                }
              >
                {user.status === "PENDING" && canApprove ? (
                  <>
                    <Button
                      onClick={() => openApprove(user)}
                      className="min-h-11 rounded-xl px-3 py-2 text-xs"
                    >
                      Approve
                    </Button>
                    <Button
                      variant="danger"
                      onClick={() => setRejectUser(user)}
                      className="min-h-11 rounded-xl px-3 py-2 text-xs"
                    >
                      Reject
                    </Button>
                  </>
                ) : null}
                {canUpdate || canAssignRoles || canAssignPerms ? (
                  <Button
                    variant="secondary"
                    onClick={() => openEdit(user)}
                    className="min-h-11 rounded-xl px-3 py-2 text-xs"
                  >
                    Edit
                  </Button>
                ) : null}
              </RowActionsMenu>
            </Card>
          );
        }}
      />

      <FormDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSubmit={handleCreateSubmit}
        title="Create user"
        dirty={createDirty}
        isPending={createMutation.isPending}
        submitLabel="Create user"
      >
        <Input
          label="Name"
          required
          value={cName}
          onChange={(e) => setCName(e.target.value)}
          error={cErrors.name}
        />
        <Input
          label="Email"
          type="email"
          required
          value={cEmail}
          onChange={(e) => setCEmail(e.target.value)}
          error={cErrors.email}
        />
        <Input
          label="Phone (optional)"
          value={cPhone}
          onChange={(e) => setCPhone(e.target.value)}
          error={cErrors.phone}
        />
        <Input
          label="Password"
          type="password"
          required
          minLength={8}
          value={cPassword}
          onChange={(e) => setCPassword(e.target.value)}
          error={cErrors.password}
        />
        <SearchableSelect
          label="Shop (leave empty for Platform user)"
          value={cShopId}
          onChange={(nextShop) => {
            setCShopId(nextShop);
            setCRoleIds([]);
          }}
          searchQuery={shopSearch}
          onSearchChange={setShopSearch}
          isLoading={shopsQuery.isFetching}
          searchPlaceholder="Search shops..."
          options={[
            { value: "", label: "Platform (no shop)" },
            ...shops.map((s) => ({ value: s._id, label: s.name.en })),
          ]}
        />
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-foreground">
            Roles ({createScope === "SHOP" ? "Shop" : "Platform"})
          </p>
          <div className="space-y-1 rounded-xl border border-border p-2">
            {scopedRolesForCreate.map((r) => (
              <label
                key={r.id}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm hover:bg-muted"
              >
                <input
                  type="checkbox"
                  checked={cRoleIds.includes(r.id)}
                  onChange={() =>
                    setCRoleIds((prev) =>
                      prev.includes(r.id) ? prev.filter((x) => x !== r.id) : [...prev, r.id],
                    )
                  }
                />
                <span>{r.name}</span>
              </label>
            ))}
          </div>
        </div>
      </FormDialog>

      <FormDialog
        open={Boolean(editUser)}
        onClose={() => setEditUser(null)}
        onSubmit={(e) => {
          e.preventDefault();
          editMutation.mutate();
        }}
        title={`Edit ${editUser?.name ?? "user"}`}
        dirty={editDirty}
        isPending={editMutation.isPending}
        submitLabel="Save changes"
        maxWidth="2xl"
      >
        <Input
          label="Name"
          required
          value={eName}
          onChange={(e) => setEName(e.target.value)}
          error={eErrors.name}
        />
        <Input
          label="Phone"
          value={ePhone}
          onChange={(e) => setEPhone(e.target.value)}
          error={eErrors.phone}
        />
        {editUser?.status !== "PENDING" ? (
          <Select
            label="Status"
            value={eStatus}
            onChange={(e) => setEStatus(e.target.value as `${UserStatus}`)}
            options={[
              { value: "ACTIVE", label: "Active" },
              { value: "DISABLED", label: "Disabled" },
            ]}
          />
        ) : null}

        {canAssignRoles ? (
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-foreground">
              Roles ({editScope === "SHOP" ? "Shop" : "Platform"})
            </p>
            <div className="space-y-1 rounded-xl border border-border p-2">
              {scopedRolesForEdit.map((r) => (
                <label
                  key={r.id}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm hover:bg-muted"
                >
                  <input
                    type="checkbox"
                    checked={eRoleIds.includes(r.id)}
                    onChange={() =>
                      setERoleIds((prev) =>
                        prev.includes(r.id) ? prev.filter((x) => x !== r.id) : [...prev, r.id],
                      )
                    }
                  />
                  <span>{r.name}</span>
                </label>
              ))}
            </div>
          </div>
        ) : null}

        {canAssignPerms ? (
          <div className="space-y-2">
            <p className="text-sm font-medium text-foreground">
              Direct permissions ({editScope === "SHOP" ? "Shop" : "Platform"})
            </p>
            <div className="space-y-3 rounded-xl border border-border p-3 text-xs">
              {groupedPermsForEdit.map(([resource, perms]) => {
                const groupKeys = perms.map((p) => p.key);
                const allGranted = groupKeys.every((k) => eGrant.includes(k));
                return (
                  <div key={resource} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                        {formatPermissionGroup(resource)}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          if (allGranted) {
                            setEGrant((prev) => prev.filter((k) => !groupKeys.includes(k)));
                          } else {
                            setEGrant((prev) => [...new Set([...prev, ...groupKeys])]);
                            setEDeny((prev) => prev.filter((k) => !groupKeys.includes(k)));
                          }
                        }}
                        className="inline-flex min-h-8 items-center rounded-lg px-2 text-xs font-semibold text-primary-text hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {allGranted ? "Inherit all" : "Select all"}
                      </button>
                    </div>
                    <div className="space-y-1">
                      {perms.map((p) => {
                        const state = eGrant.includes(p.key)
                          ? "grant"
                          : eDeny.includes(p.key)
                            ? "deny"
                            : "inherit";
                        return (
                          <div
                            key={p.key}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-2 py-1 hover:bg-muted"
                          >
                            <span className="font-medium text-foreground">
                              {formatPermissionLabel(p.key)}
                            </span>
                            <div className="w-32 shrink-0">
                              <Select
                                aria-label={`Override ${formatPermissionLabel(p.key)}`}
                                value={state}
                                onValueChange={(v) => {
                                  setEGrant((prev) =>
                                    v === "grant"
                                      ? [...prev.filter((x) => x !== p.key), p.key]
                                      : prev.filter((x) => x !== p.key),
                                  );
                                  setEDeny((prev) =>
                                    v === "deny"
                                      ? [...prev.filter((x) => x !== p.key), p.key]
                                      : prev.filter((x) => x !== p.key),
                                  );
                                }}
                                options={[
                                  { value: "inherit", label: "Inherit" },
                                  { value: "grant", label: "Grant" },
                                  { value: "deny", label: "Deny" },
                                ]}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </FormDialog>

      <FormDialog
        open={Boolean(approveUser)}
        onClose={() => setApproveUser(null)}
        onSubmit={(e) => {
          e.preventDefault();
          approveMutation.mutate();
        }}
        title={`Approve ${approveUser?.name ?? ""}`}
        dirty={Boolean(approveUser)}
        isPending={approveMutation.isPending}
        submitLabel="Approve user"
        submitDisabled={!approveShopId || !approveRoleId}
      >
        <SearchableSelect
          label="Assign shop"
          required
          value={approveShopId}
          onChange={setApproveShopId}
          searchQuery={shopSearch}
          onSearchChange={setShopSearch}
          isLoading={shopsQuery.isFetching}
          searchPlaceholder="Search shops..."
          options={shops.map((s) => ({ value: s._id, label: `${s.name.en} (/${s.slug})` }))}
        />
        <Select
          label="Assign role"
          required
          value={approveRoleId}
          onChange={(e) => setApproveRoleId(e.target.value)}
          options={roles
            .filter((r) => r.scope === "SHOP")
            .map((r) => ({ value: r.id, label: r.name }))}
        />
      </FormDialog>

      <FormDialog
        open={Boolean(rejectUser)}
        onClose={() => setRejectUser(null)}
        onSubmit={(e) => {
          e.preventDefault();
          rejectMutation.mutate();
        }}
        title={`Reject ${rejectUser?.name ?? ""}`}
        dirty={Boolean(rejectReason.trim())}
        isPending={rejectMutation.isPending}
        submitLabel="Reject user"
        submitVariant="danger"
      >
        <Textarea
          label="Reason (optional)"
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
        />
      </FormDialog>

      <ConfirmDialog
        open={Boolean(deleteUser)}
        onClose={() => setDeleteUser(null)}
        onConfirm={() => deleteUser && deleteMutation.mutate(deleteUser.id)}
        title="Delete user"
        description={`Soft-delete "${deleteUser?.name}" (${deleteUser?.email})?`}
        confirmLabel="Delete"
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}

export default function SuperadminUsersPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading users..." fullScreen={false} />}>
      <SuperadminUsersContent />
    </Suspense>
  );
}
