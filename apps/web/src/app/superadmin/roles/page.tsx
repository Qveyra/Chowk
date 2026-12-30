"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { RoleScope, type PermissionDto, type RoleDto } from "@chowk/shared";
import { Badge } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { DataTable, type DataTableColumn } from "../../../components/ui/data-table";
import { ConfirmDialog, FormDialog } from "../../../components/ui/dialog";
import { FilterBar } from "../../../components/ui/filter-bar";
import { Input } from "../../../components/ui/input";
import { PageHeader } from "../../../components/ui/page-header";
import { PageLoader } from "../../../components/ui/page-loader";
import { RowActionsMenu } from "../../../components/ui/row-actions-menu";
import { Select } from "../../../components/ui/select";
import { useToast } from "../../../components/ui/toast";
import {
  formatPermissionGroup,
  formatPermissionLabel,
  formatRoleScope,
} from "../../../lib/admin-formatters";
import { useAuth } from "../../../lib/auth-context";
import { extractFieldErrors, friendlyErrorMessage } from "../../../lib/error-helpers";

interface RoleFormState {
  id?: string;
  name: string;
  slug: string;
  description: string;
  scope: `${RoleScope}`;
  permissions: string[];
}

const EMPTY_ROLE: RoleFormState = {
  name: "",
  slug: "",
  description: "",
  scope: "SHOP",
  permissions: [],
};

const VALID_SCOPES = new Set<string>(Object.values(RoleScope));

function SuperadminRolesContent() {
  const { authedFetch, hasPermission } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const rawScope = searchParams.get("scope") ?? "";
  const scopeFilter = VALID_SCOPES.has(rawScope) ? rawScope : "";

  const updateUrl = (nextScope: string) => {
    const next = new URLSearchParams();
    if (nextScope) next.set("scope", nextScope);
    const qs = next.toString();
    router.push(qs ? `/superadmin/roles?${qs}` : "/superadmin/roles");
  };

  const canCreate = hasPermission("roles:create");
  const canUpdate = hasPermission("roles:update");
  const canDelete = hasPermission("roles:delete");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<RoleFormState>(EMPTY_ROLE);
  const [initialForm, setInitialForm] = useState<RoleFormState>(EMPTY_ROLE);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<RoleDto | null>(null);

  const rolesQuery = useQuery({
    queryKey: ["superadmin", "roles"],
    enabled: hasPermission("roles:read"),
    queryFn: () => authedFetch<RoleDto[]>("roles"),
  });

  const permissionsQuery = useQuery({
    queryKey: ["permissions"],
    queryFn: () => authedFetch<PermissionDto[]>("permissions"),
  });

  const allPermissions = useMemo(() => permissionsQuery.data?.data ?? [], [permissionsQuery.data]);

  const groupedPermissions = useMemo(() => {
    const allowed = allPermissions.filter((p) => p.scope === "BOTH" || p.scope === form.scope);
    const groups = new Map<string, PermissionDto[]>();
    for (const perm of allowed) {
      const resource = perm.key.split(":")[0] ?? "other";
      const list = groups.get(resource);
      if (list) list.push(perm);
      else groups.set(resource, [perm]);
    }
    return [...groups.entries()];
  }, [allPermissions, form.scope]);

  const saveMutation = useMutation({
    mutationFn: (payload: { id?: string; body: Record<string, unknown> }) =>
      payload.id
        ? authedFetch<RoleDto>(`roles/${payload.id}`, {
            method: "PATCH",
            body: JSON.stringify(payload.body),
          })
        : authedFetch<RoleDto>("roles", {
            method: "POST",
            body: JSON.stringify(payload.body),
          }),
    onSuccess: () => {
      setDialogOpen(false);
      queryClient.invalidateQueries({ queryKey: ["superadmin", "roles"] });
      showToast("Role saved.", "success");
    },
    onError: (err) => {
      setFieldErrors(extractFieldErrors(err));
      setFormError(friendlyErrorMessage(err));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => authedFetch(`roles/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ["superadmin", "roles"] });
      showToast("Role deleted.", "success");
    },
    onError: (err) => {
      setDeleteTarget(null);
      showToast(friendlyErrorMessage(err), "error");
    },
  });

  const openCreate = () => {
    setFieldErrors({});
    setFormError(null);
    setForm(EMPTY_ROLE);
    setInitialForm(EMPTY_ROLE);
    setDialogOpen(true);
  };

  const openEdit = (role: RoleDto) => {
    setFieldErrors({});
    setFormError(null);
    const next: RoleFormState = {
      id: role.id,
      name: role.name,
      slug: role.slug,
      description: role.description,
      scope: role.scope,
      permissions: role.permissions,
    };
    setForm(next);
    setInitialForm(next);
    setDialogOpen(true);
  };

  const roleDirty = JSON.stringify(form) !== JSON.stringify(initialForm);

  const toggleGroupPermissions = (keys: string[], selectAll: boolean) => {
    setForm((prev) => {
      const current = new Set(prev.permissions);
      if (selectAll) {
        for (const k of keys) current.add(k);
      } else {
        for (const k of keys) current.delete(k);
      }
      return { ...prev, permissions: [...current] };
    });
  };

  const togglePermission = (key: string) => {
    setForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(key)
        ? prev.permissions.filter((p) => p !== key)
        : [...prev.permissions, key],
    }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    const allowedKeys = new Set(
      allPermissions.filter((p) => p.scope === "BOTH" || p.scope === form.scope).map((p) => p.key),
    );
    const filteredPerms = form.permissions.filter((p) => allowedKeys.has(p));

    if (form.id) {
      saveMutation.mutate({
        id: form.id,
        body: {
          name: form.name.trim(),
          description: form.description.trim(),
          scope: form.scope,
          permissions: filteredPerms,
        },
      });
    } else {
      saveMutation.mutate({
        body: {
          name: form.name.trim(),
          slug: form.slug.trim().toLowerCase(),
          description: form.description.trim(),
          scope: form.scope,
          permissions: filteredPerms,
        },
      });
    }
  };

  const allRoles = useMemo(() => rolesQuery.data?.data ?? [], [rolesQuery.data]);
  const roles = useMemo(
    () => (scopeFilter ? allRoles.filter((r) => r.scope === scopeFilter) : allRoles),
    [allRoles, scopeFilter],
  );

  const columns: DataTableColumn<RoleDto>[] = [
    {
      key: "role",
      header: "Role",
      render: (role) => (
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-foreground">{role.name}</span>
            {role.isSystem ? <Badge variant="info">System</Badge> : null}
          </div>
          <p className="text-xs text-muted-foreground">
            {role.slug} · {role.description}
          </p>
        </div>
      ),
    },
    {
      key: "scope",
      header: "Scope",
      render: (role) => (
        <span className="font-medium text-foreground">{formatRoleScope(role.scope)}</span>
      ),
    },
    {
      key: "permissions",
      header: "Permissions",
      render: (role) => (
        <span className="text-xs text-muted-foreground">
          {role.permissions.includes("*")
            ? "All permissions (*)"
            : `${role.permissions.length} permissions`}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (role) =>
        role.isSystem ? (
          <Badge variant="neutral">Locked</Badge>
        ) : (
          <RowActionsMenu
            menuLabel={`Actions for ${role.name}`}
            overflowActions={
              canDelete
                ? [
                    {
                      label: "Delete",
                      destructive: true,
                      onClick: () => setDeleteTarget(role),
                    },
                  ]
                : []
            }
          >
            {canUpdate ? (
              <Button
                variant="secondary"
                onClick={() => openEdit(role)}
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
        title="Roles"
        actions={
          canCreate ? (
            <Button onClick={openCreate} className="min-h-11 rounded-xl px-4 py-2 text-sm">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New role</span>
            </Button>
          ) : undefined
        }
      />

      <FilterBar
        columns={2}
        hasActiveFilters={Boolean(scopeFilter)}
        onClear={() => router.push("/superadmin/roles")}
      >
        <Select
          label="Scope"
          value={scopeFilter}
          onChange={(e) => updateUrl(e.target.value)}
          options={[
            { value: "", label: "All scopes" },
            ...Object.values(RoleScope).map((s) => ({
              value: s,
              label: formatRoleScope(s),
            })),
          ]}
        />
      </FilterBar>

      <DataTable
        items={roles}
        getKey={(r) => r.id}
        columns={columns}
        isLoading={rolesQuery.isLoading}
        isError={rolesQuery.isError}
        onRetry={() => void rolesQuery.refetch()}
        loadingLabel="Loading roles..."
        errorTitle="Could not load roles."
        emptyTitle="No roles found"
        emptyDescription="Try clearing the scope filter or create a custom role."
        renderMobileCard={(role) => (
          <Card key={role.id} className="space-y-3 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-foreground">{role.name}</p>
                  {role.isSystem ? <Badge variant="info">System</Badge> : null}
                </div>
                <p className="text-xs text-muted-foreground">
                  {role.slug} · {role.description}
                </p>
              </div>
              <Badge variant="neutral">{formatRoleScope(role.scope)}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {role.permissions.includes("*")
                ? "All permissions (*)"
                : `${role.permissions.length} permissions`}
            </p>
            {role.isSystem ? (
              <div className="flex justify-end">
                <Badge variant="neutral">Locked</Badge>
              </div>
            ) : (
              <RowActionsMenu
                menuLabel={`Actions for ${role.name}`}
                overflowActions={
                  canDelete
                    ? [
                        {
                          label: "Delete",
                          destructive: true,
                          onClick: () => setDeleteTarget(role),
                        },
                      ]
                    : []
                }
              >
                {canUpdate ? (
                  <Button
                    variant="secondary"
                    onClick={() => openEdit(role)}
                    className="min-h-11 rounded-xl px-3 py-2 text-xs"
                  >
                    Edit
                  </Button>
                ) : null}
              </RowActionsMenu>
            )}
          </Card>
        )}
      />

      <FormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSubmit={handleSubmit}
        title={form.id ? "Edit role" : "New role"}
        error={formError}
        dirty={roleDirty}
        isPending={saveMutation.isPending}
        submitLabel="Save role"
        maxWidth="2xl"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input
            label="Name"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            error={fieldErrors.name}
          />
          <Input
            label="Slug"
            required
            disabled={Boolean(form.id)}
            value={form.slug}
            onChange={(e) => setForm({ ...form, slug: e.target.value })}
            error={fieldErrors.slug}
            placeholder="menu_editor"
          />
        </div>
        <Input
          label="Description"
          required
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          error={fieldErrors.description}
        />
        <Select
          label="Scope"
          value={form.scope}
          onChange={(e) =>
            setForm({ ...form, scope: e.target.value as `${RoleScope}`, permissions: [] })
          }
          options={[
            { value: "SHOP", label: "Shop" },
            { value: "PLATFORM", label: "Platform" },
          ]}
        />

        <div className="space-y-3">
          <p className="text-sm font-semibold text-foreground">
            Permissions ({formatRoleScope(form.scope)})
          </p>
          <div className="space-y-3 rounded-xl border border-border p-3">
            {groupedPermissions.map(([resource, perms]) => {
              const groupKeys = perms.map((p) => p.key);
              const allSelected = groupKeys.every((k) => form.permissions.includes(k));
              return (
                <div key={resource} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                      {formatPermissionGroup(resource)}
                    </p>
                    <button
                      type="button"
                      onClick={() => toggleGroupPermissions(groupKeys, !allSelected)}
                      className="inline-flex min-h-8 items-center rounded-lg px-2 text-xs font-semibold text-primary-text hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {allSelected ? "Clear all" : "Select all"}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {perms.map((perm) => (
                      <label
                        key={perm.key}
                        className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs hover:bg-muted"
                      >
                        <input
                          type="checkbox"
                          checked={form.permissions.includes(perm.key)}
                          onChange={() => togglePermission(perm.key)}
                          className="h-4 w-4"
                        />
                        <span className="font-medium text-foreground">
                          {formatPermissionLabel(perm.key)}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </FormDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete role"
        description={`Delete custom role "${deleteTarget?.name}"? Roles assigned to users cannot be deleted.`}
        confirmLabel="Delete"
        isPending={deleteMutation.isPending}
      />
    </div>
  );
}

export default function SuperadminRolesPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading roles..." fullScreen={false} />}>
      <SuperadminRolesContent />
    </Suspense>
  );
}
