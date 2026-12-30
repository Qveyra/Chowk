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

export function formatShopStatus(status: string): string {
  return SHOP_STATUS_LABELS[status] ?? toTitleCase(status);
}

export function formatTemplateType(templateType: string): string {
  return TEMPLATE_TYPE_LABELS[templateType] ?? toTitleCase(templateType);
}

export function formatBusinessType(businessType: string): string {
  return toTitleCase(businessType);
}
