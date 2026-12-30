const SHOP_STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Active",
  DRAFT: "Draft",
  SUSPENDED: "Suspended",
};

const TEMPLATE_TYPE_LABELS: Record<string, string> = {
  GENERAL: "General",
  MENU_QR: "Menu QR",
  TRACKING: "Tracking",
};

function toTitleCase(raw: string): string {
  return raw
    .toLowerCase()
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

const USER_STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Active",
  PENDING: "Pending",
  DISABLED: "Disabled",
};

const ROLE_SCOPE_LABELS: Record<string, string> = {
  PLATFORM: "Platform",
  SHOP: "Shop",
};

export function formatShopStatus(status: string): string {
  return SHOP_STATUS_LABELS[status] ?? toTitleCase(status);
}

export function formatUserStatus(status: string): string {
  return USER_STATUS_LABELS[status] ?? toTitleCase(status);
}

export function formatRoleScope(scope: string): string {
  return ROLE_SCOPE_LABELS[scope] ?? toTitleCase(scope);
}

export function formatTemplateType(templateType: string): string {
  return TEMPLATE_TYPE_LABELS[templateType] ?? toTitleCase(templateType);
}

export function formatBusinessType(businessType: string): string {
  return toTitleCase(businessType);
}

const PERMISSION_ACTION_LABELS: Record<string, string> = {
  read: "View",
  create: "Create",
  update: "Edit",
  delete: "Delete",
  approve: "Approve",
  reject: "Reject",
  "assign-roles": "Assign roles",
  "assign-permissions": "Assign permissions",
  bulk: "Bulk manage",
  manage: "Manage",
};

export function formatPermissionGroup(resource: string): string {
  return toTitleCase(resource);
}

export function formatPermissionLabel(key: string): string {
  const [resource, action] = key.split(":");
  if (!action) return toTitleCase(key);
  const actionLabel = PERMISSION_ACTION_LABELS[action] ?? toTitleCase(action);
  const resourceLabel = toTitleCase(resource ?? "").toLowerCase();
  if (action.startsWith("assign-")) return actionLabel;
  return `${actionLabel} ${resourceLabel}`;
}
