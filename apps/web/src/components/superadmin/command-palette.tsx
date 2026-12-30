"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  LayoutDashboard,
  Megaphone,
  Search,
  Settings,
  ShieldCheck,
  Store,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import type { ShopRecord } from "../../lib/admin-types";
import { useAuth } from "../../lib/auth-context";
import { Spinner } from "../ui/spinner";

interface PageEntry {
  href: string;
  label: string;
  group: string;
  keywords: string;
  permission?: string;
  icon: LucideIcon;
}

const SUPERADMIN_PAGES: PageEntry[] = [
  {
    href: "/superadmin",
    label: "Dashboard",
    group: "Overview",
    keywords: "home overview stats recent",
    icon: LayoutDashboard,
  },
  {
    href: "/superadmin/shops",
    label: "Shops",
    group: "Manage",
    keywords: "tenants stores list",
    permission: "shops:read",
    icon: Store,
  },
  {
    href: "/superadmin/shops/new",
    label: "New shop",
    group: "Manage",
    keywords: "create add onboard shop",
    permission: "shops:create",
    icon: Store,
  },
  {
    href: "/superadmin/users",
    label: "Users",
    group: "Manage",
    keywords: "accounts pending approve",
    permission: "users:read",
    icon: Users,
  },
  {
    href: "/superadmin/roles",
    label: "Roles",
    group: "Manage",
    keywords: "permissions rbac access",
    permission: "roles:read",
    icon: ShieldCheck,
  },
  {
    href: "/superadmin/ads",
    label: "Ads",
    group: "Growth",
    keywords: "promotions banners campaigns",
    permission: "ads:read",
    icon: Megaphone,
  },
  {
    href: "/superadmin/settings",
    label: "Settings",
    group: "System",
    keywords: "platform registration sms phone",
    permission: "settings:read",
    icon: Settings,
  },
];

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { authedFetch, hasPermission } = useAuth();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [shops, setShops] = useState<ShopRecord[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const canReadShops = hasPermission("shops:read");

  useEffect(() => {
    if (!open) {
      setQuery("");
      setDebouncedQuery("");
      setShops([]);
      setSearching(false);
      setSearchError(false);
      setActiveIndex(0);
      return;
    }
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setDebouncedQuery("");
      setShops([]);
      setSearching(false);
      setSearchError(false);
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedQuery(trimmed);
    }, 300);
    return () => clearTimeout(timer);
  }, [open, query]);

  useEffect(() => {
    if (!open || !canReadShops || !debouncedQuery) {
      setShops([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    setSearching(true);
    setSearchError(false);

    const params = new URLSearchParams({ q: debouncedQuery, limit: "8" });
    authedFetch<ShopRecord[]>(`shops?${params.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted) {
          setShops(res.data);
          setSearching(false);
        }
      })
      .catch((err) => {
        if (
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          return;
        }
        setShops([]);
        setSearchError(true);
        setSearching(false);
      });

    return () => controller.abort();
  }, [authedFetch, canReadShops, debouncedQuery, open]);

  const permittedPages = useMemo(
    () => SUPERADMIN_PAGES.filter((p) => !p.permission || hasPermission(p.permission)),
    [hasPermission],
  );

  const filteredPages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return permittedPages;
    return permittedPages.filter(
      (p) =>
        p.label.toLowerCase().includes(q) ||
        p.group.toLowerCase().includes(q) ||
        p.keywords.toLowerCase().includes(q),
    );
  }, [permittedPages, query]);

  const results = useMemo(() => {
    const items: Array<{
      key: string;
      href: string;
      label: string;
      subtitle: string;
      icon: LucideIcon;
    }> = filteredPages.map((p) => ({
      key: `page:${p.href}`,
      href: p.href,
      label: p.label,
      subtitle: p.group,
      icon: p.icon,
    }));
    for (const shop of shops) {
      items.push({
        key: `shop:${shop._id}`,
        href: `/superadmin/shops/${shop._id}`,
        label: shop.name.en || shop.slug,
        subtitle: `/${shop.slug} · ${shop.status}`,
        icon: Store,
      });
    }
    return items;
  }, [filteredPages, shops]);

  useEffect(() => {
    setActiveIndex(0);
  }, [results.length, query]);

  if (!open) return null;

  const selectItem = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-card shadow-lg"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onClose();
          } else if (e.key === "ArrowDown" && results.length > 0) {
            e.preventDefault();
            setActiveIndex((prev) => (prev + 1) % results.length);
          } else if (e.key === "ArrowUp" && results.length > 0) {
            e.preventDefault();
            setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
          } else if (e.key === "Enter" && results[activeIndex]) {
            e.preventDefault();
            selectItem(results[activeIndex].href);
          }
        }}
      >
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={canReadShops ? "Search pages or shops..." : "Search pages..."}
            aria-label="Search pages and shops"
            className="min-h-10 w-full bg-transparent text-sm text-foreground placeholder:text-placeholder focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {searching ? (
            <div className="flex items-center justify-center py-6">
              <Spinner label="Searching shops..." />
            </div>
          ) : null}

          {!searching && searchError ? (
            <p className="px-3 py-2 text-xs text-destructive">
              Could not search shops right now. Showing matching pages.
            </p>
          ) : null}

          {!searching && results.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm font-medium text-foreground">No matching results</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Try a different page name or shop slug.
              </p>
            </div>
          ) : null}

          {results.length > 0 ? (
            <ul role="listbox" aria-label="Search results" className="space-y-1">
              {results.map((item, idx) => {
                const Icon = item.icon;
                const active = idx === activeIndex;
                return (
                  <li key={item.key} role="option" aria-selected={active}>
                    <button
                      type="button"
                      onClick={() => selectItem(item.href)}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
                        active
                          ? "bg-accent-surface text-primary-text"
                          : "text-foreground hover:bg-muted"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate font-medium">{item.label}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                        <span>{item.subtitle}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
          <span>Use ↑↓ to navigate, Enter to open</span>
          <span>Esc to close</span>
        </div>
      </div>
    </div>
  );
}
