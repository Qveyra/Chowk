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
