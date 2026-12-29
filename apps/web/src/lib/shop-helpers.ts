import type {
  PublicCatalogCategory,
  PublicCatalogItem,
  PublicShop,
  PublicShopHours,
  PublicShopLocation,
} from "@chowk/shared";

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function resolveLanguage(
  shop: Pick<PublicShop, "defaultLanguage" | "enabledLanguages">,
  langParam?: string | string[] | null,
): string {
  const raw = Array.isArray(langParam) ? langParam[0] : langParam;
  const candidate = raw?.trim().toLowerCase();
  if (candidate && shop.enabledLanguages.includes(candidate)) {
    return candidate;
  }
  if (shop.enabledLanguages.includes(shop.defaultLanguage)) {
    return shop.defaultLanguage;
  }
  return shop.enabledLanguages[0] ?? "en";
}

export function localized(
  text: Record<string, string> | undefined | null,
  lang: string,
  fallbackLang = "en",
): string {
  if (!text) return "";
  const direct = text[lang]?.trim();
  if (direct) return direct;
  const fallback = text[fallbackLang]?.trim();
  if (fallback) return fallback;
  const english = text.en?.trim();
  if (english) return english;
  return "";
}

export function telHref(phone?: string | null): string | null {
  if (!phone) return null;
  const cleaned = phone.trim().replace(/[^\d+]/g, "");
  return /\d/.test(cleaned) ? `tel:${cleaned}` : null;
}

export function whatsappHref(whatsapp?: string | null): string | null {
  if (!whatsapp) return null;
  const digits = whatsapp.replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}` : null;
}

export function mapHref(location?: PublicShopLocation | null): string | null {
  if (!location) return null;
  const mapUrl = location.mapUrl?.trim();
  if (mapUrl) return mapUrl;
  if (typeof location.lat === "number" && typeof location.lng === "number") {
    return `https://www.google.com/maps/search/?api=1&query=${location.lat},${location.lng}`;
  }
  return null;
}

export function extractCoordsFromMapUrl(url: string): { lat: number; lng: number } | null {
  const trimmed = url.trim();
  if (!trimmed) return null;

  // Match !3d<lat>!4d<lng> (most accurate pin coordinates in Google Maps place URLs)
  const pinMatch = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(trimmed);
  if (pinMatch?.[1] && pinMatch[2]) {
    const lat = Number(pinMatch[1]);
    const lng = Number(pinMatch[2]);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lng) <= 180
    ) {
      return { lat, lng };
    }
  }

  // Match @<lat>,<lng>
  const atMatch = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(trimmed);
  if (atMatch?.[1] && atMatch[2]) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lng) <= 180
    ) {
      return { lat, lng };
    }
  }

  // Match query params ?q=lat,lng / ?query=lat,lng / ?ll=lat,lng / ?center=lat,lng
  try {
    const parsed = new URL(trimmed);
    for (const key of ["q", "query", "ll", "center"]) {
      const val = parsed.searchParams.get(key)?.trim();
      if (!val) continue;
      const coordMatch = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/.exec(val);
      if (coordMatch?.[1] && coordMatch[2]) {
        const lat = Number(coordMatch[1]);
        const lng = Number(coordMatch[2]);
        if (
          Number.isFinite(lat) &&
          Number.isFinite(lng) &&
          Math.abs(lat) <= 90 &&
          Math.abs(lng) <= 180
        ) {
          return { lat, lng };
        }
      }
    }
  } catch {
    return null;
  }

  return null;
}

function isGoogleMapsHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === "google.com" ||
    host.endsWith(".google.com") ||
    host === "google.com.np" ||
    host.endsWith(".google.com.np")
  );
}

export function googleMapsEmbedSrc(location?: PublicShopLocation | null): string | null {
  if (!location) return null;
  const mapUrl = location.mapUrl?.trim();

  if (mapUrl) {
    try {
      const parsed = new URL(mapUrl);
      if (
        (parsed.protocol === "https:" || parsed.protocol === "http:") &&
        isGoogleMapsHost(parsed.hostname) &&
        parsed.searchParams.get("output") === "embed"
      ) {
        return `https://${parsed.hostname}${parsed.pathname}${parsed.search}`;
      }

      const coords = extractCoordsFromMapUrl(mapUrl);
      if (coords) {
        return `https://maps.google.com/maps?q=${coords.lat},${coords.lng}&z=16&output=embed`;
      }

      // Extract ?q=<place> or /place/<name>
      const q = parsed.searchParams.get("q") ?? parsed.searchParams.get("query");
      if (q?.trim()) {
        return `https://maps.google.com/maps?q=${encodeURIComponent(q.trim())}&z=16&output=embed`;
      }
      const placeMatch = /\/maps\/place\/([^/]+)/.exec(parsed.pathname);
      if (placeMatch?.[1]) {
        const place = decodeURIComponent(placeMatch[1]).replace(/\+/g, " ").trim();
        if (place) {
          return `https://maps.google.com/maps?q=${encodeURIComponent(place)}&z=16&output=embed`;
        }
      }
    } catch {
      // Ignore invalid URL and fall back below
    }
  }

  if (typeof location.lat === "number" && typeof location.lng === "number") {
    return `https://maps.google.com/maps?q=${location.lat},${location.lng}&z=16&output=embed`;
  }

  return null;
}

export function websiteHref(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function formatPrice(price?: number | null): string | null {
  if (typeof price !== "number" || Number.isNaN(price)) return null;
  return `Rs. ${new Intl.NumberFormat("en-US").format(price)}`;
}

function parseMinutes(hhmm: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function getKathmanduDayAndMinutes(now: Date): { day: number; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kathmandu",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "Sun";
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return {
    day: WEEKDAY_MAP[weekday] ?? 0,
    minutes: hour * 60 + minute,
  };
}

export function isOpenNow(
  hours: PublicShopHours[] | undefined | null,
  now: Date = new Date(),
): boolean {
  if (!hours || hours.length === 0) return false;
  const { day, minutes } = getKathmanduDayAndMinutes(now);

  const todayEntry = hours.find((h) => h.day === day);
  if (todayEntry && !todayEntry.closed) {
    const openMin = parseMinutes(todayEntry.open);
    const closeMin = parseMinutes(todayEntry.close);
    if (openMin !== null && closeMin !== null) {
      if (openMin < closeMin && minutes >= openMin && minutes < closeMin) {
        return true;
      }
      if (openMin > closeMin && minutes >= openMin) {
        return true;
      }
    }
  }

  const yesterday = (day + 6) % 7;
  const yesterdayEntry = hours.find((h) => h.day === yesterday);
  if (yesterdayEntry && !yesterdayEntry.closed) {
    const openMin = parseMinutes(yesterdayEntry.open);
    const closeMin = parseMinutes(yesterdayEntry.close);
    if (openMin !== null && closeMin !== null && openMin > closeMin && minutes < closeMin) {
      return true;
    }
  }

  return false;
}

const SHORT_DAY_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const SHORT_DAY_NE = ["आइत", "सोम", "मंगल", "बुध", "बिही", "शुक्र", "शनि"];

const NEPALI_DIGITS = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];

function toNepaliDigits(input: string): string {
  return input.replace(/\d/g, (d) => NEPALI_DIGITS[Number(d)] ?? d);
}

export function formatTime12h(hhmm: string, lang: string): string {
  const total = parseMinutes(hhmm);
  if (total === null) return hhmm;
  const hour24 = Math.floor(total / 60);
  const minute = total % 60;
  const minuteStr = String(minute).padStart(2, "0");
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;

  if (lang === "ne") {
    const period = hour24 < 12 ? "बिहान" : hour24 < 17 ? "दिउँसो" : hour24 < 20 ? "बेलुका" : "राति";
    return `${period} ${toNepaliDigits(`${hour12}:${minuteStr}`)}`;
  }

  const ampm = hour24 < 12 ? "AM" : "PM";
  return `${hour12}:${minuteStr} ${ampm}`;
}

export interface HoursStatusSummary {
  isOpen: boolean;
  label: string;
}

export function getHoursStatusSummary(
  hours: PublicShopHours[] | undefined | null,
  lang: string,
  now: Date = new Date(),
): HoursStatusSummary {
  if (!hours || hours.length === 0) {
    return { isOpen: false, label: lang === "ne" ? "बन्द छ" : "Closed" };
  }

  const { day, minutes } = getKathmanduDayAndMinutes(now);
  const todayEntry = hours.find((h) => h.day === day);

  if (todayEntry && !todayEntry.closed) {
    const openMin = parseMinutes(todayEntry.open);
    const closeMin = parseMinutes(todayEntry.close);
    if (openMin !== null && closeMin !== null) {
      if (
        (openMin < closeMin && minutes >= openMin && minutes < closeMin) ||
        (openMin > closeMin && minutes >= openMin)
      ) {
        const closeTime = formatTime12h(todayEntry.close, lang);
        return {
          isOpen: true,
          label: lang === "ne" ? `अहिले खुला · ${closeTime} सम्म` : `Open now · Closes ${closeTime}`,
        };
      }
      if (openMin > minutes) {
        const openTime = formatTime12h(todayEntry.open, lang);
        return {
          isOpen: false,
          label: lang === "ne" ? `बन्द · ${openTime} मा खुल्छ` : `Closed · Opens ${openTime}`,
        };
      }
    }
  }

  const yesterday = (day + 6) % 7;
  const yesterdayEntry = hours.find((h) => h.day === yesterday);
  if (yesterdayEntry && !yesterdayEntry.closed) {
    const openMin = parseMinutes(yesterdayEntry.open);
    const closeMin = parseMinutes(yesterdayEntry.close);
    if (openMin !== null && closeMin !== null && openMin > closeMin && minutes < closeMin) {
      const closeTime = formatTime12h(yesterdayEntry.close, lang);
      return {
        isOpen: true,
        label: lang === "ne" ? `अहिले खुला · ${closeTime} सम्म` : `Open now · Closes ${closeTime}`,
      };
    }
  }

  for (let offset = 1; offset <= 7; offset += 1) {
    const nextDay = (day + offset) % 7;
    const entry = hours.find((h) => h.day === nextDay);
    if (entry && !entry.closed && parseMinutes(entry.open) !== null) {
      const dayName = (lang === "ne" ? SHORT_DAY_NE : SHORT_DAY_EN)[nextDay] ?? "";
      const openTime = formatTime12h(entry.open, lang);
      return {
        isOpen: false,
        label:
          lang === "ne"
            ? `बन्द · ${dayName} ${openTime} मा खुल्छ`
            : `Closed · Opens ${dayName} ${openTime}`,
      };
    }
  }

  return { isOpen: false, label: lang === "ne" ? "बन्द छ" : "Closed" };
}

export interface CategoryGroup {
  category: PublicCatalogCategory | null;
  items: PublicCatalogItem[];
}

export function groupItemsByCategory(
  categories: PublicCatalogCategory[],
  items: PublicCatalogItem[],
): CategoryGroup[] {
  const sortedCategories = [...categories].sort((a, b) => a.sortOrder - b.sortOrder);
  const sortedItems = [...items].sort((a, b) => a.sortOrder - b.sortOrder);
  const byCategory = new Map<string, PublicCatalogItem[]>();
  const uncategorized: PublicCatalogItem[] = [];

  for (const item of sortedItems) {
    if (item.categoryId) {
      const list = byCategory.get(item.categoryId);
      if (list) list.push(item);
      else byCategory.set(item.categoryId, [item]);
    } else {
      uncategorized.push(item);
    }
  }

  const groups: CategoryGroup[] = [];
  for (const category of sortedCategories) {
    const categoryItems = byCategory.get(category.id);
    if (categoryItems && categoryItems.length > 0) {
      groups.push({ category, items: categoryItems });
      byCategory.delete(category.id);
    }
  }

  for (const remaining of byCategory.values()) {
    uncategorized.push(...remaining);
  }

  if (uncategorized.length > 0) {
    groups.push({ category: null, items: uncategorized });
  }

  return groups;
}
