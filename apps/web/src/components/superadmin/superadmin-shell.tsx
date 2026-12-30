"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ChevronRight,
  ChevronUp,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldCheck,
  Store,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "../../lib/auth-context";
import { PageLoader } from "../ui/page-loader";
import { ThemeToggle } from "../ui/theme-toggle";
import { CommandPalette } from "./command-palette";

const SIDEBAR_STORAGE_KEY = "qveyra.superadmin.sidebar-collapsed";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  permission?: string;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [{ href: "/superadmin", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Manage",
    items: [
      { href: "/superadmin/shops", label: "Shops", icon: Store, permission: "shops:read" },
      { href: "/superadmin/users", label: "Users", icon: Users, permission: "users:read" },
      { href: "/superadmin/roles", label: "Roles", icon: ShieldCheck, permission: "roles:read" },
    ],
  },
  {
    label: "Growth",
    items: [{ href: "/superadmin/ads", label: "Ads", icon: Megaphone, permission: "ads:read" }],
  },
  {
    label: "System",
    items: [
      {
        href: "/superadmin/settings",
        label: "Settings",
        icon: Settings,
        permission: "settings:read",
      },
    ],
  },
];

interface BreadcrumbSegment {
  label: string;
  href?: string;
}

function buildBreadcrumbs(pathname: string): BreadcrumbSegment[] {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length <= 1) {
    return [{ label: "Superadmin", href: "/superadmin" }, { label: "Dashboard" }];
  }

  const crumbs: BreadcrumbSegment[] = [{ label: "Superadmin", href: "/superadmin" }];
  const section = segments[1];
  const sectionLabels: Record<string, string> = {
    shops: "Shops",
    users: "Users",
    roles: "Roles",
    ads: "Ads",
    settings: "Settings",
  };

  if (section) {
    const label = sectionLabels[section] ?? section;
    if (segments.length === 2) {
      crumbs.push({ label });
    } else {
      crumbs.push({ label, href: `/superadmin/${section}` });
      const sub = segments[2];
      if (section === "shops" && sub === "new") {
        crumbs.push({ label: "New shop" });
      } else if (section === "shops") {
        crumbs.push({ label: "Shop details" });
      } else if (sub) {
        crumbs.push({ label: sub });
      }
    }
  }
  return crumbs;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SA";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export function SuperadminShell({ children }: { children: ReactNode }) {
  const { user, isLoading, isAuthenticated, hasPermission, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const [collapsed, setCollapsed] = useState(false);
  const [sidebarReady, setSidebarReady] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [navMenuOpen, setNavMenuOpen] = useState(false);
  const [sidebarMenuOpen, setSidebarMenuOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  const navMenuRef = useRef<HTMLDivElement>(null);
  const sidebarMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === "true") {
        setCollapsed(true);
      }
    } catch {
      // Ignore storage access errors
    } finally {
      setSidebarReady(true);
    }
  }, []);

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated || !user) {
      router.replace("/login");
      return;
    }
    if (user.shopId !== null) {
      router.replace("/admin");
    }
  }, [isAuthenticated, isLoading, router, user]);

  useEffect(() => {
    setDrawerOpen(false);
    setNavMenuOpen(false);
    setSidebarMenuOpen(false);
    setPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (navMenuRef.current && !navMenuRef.current.contains(e.target as Node)) {
        setNavMenuOpen(false);
      }
      if (sidebarMenuRef.current && !sidebarMenuRef.current.contains(e.target as Node)) {
        setSidebarMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  if (isLoading || !sidebarReady) {
    return <PageLoader label="Checking session..." />;
  }

  if (!isAuthenticated || !user) {
    return <PageLoader label="Redirecting to sign in..." />;
  }

  if (user.shopId !== null) {
    return <PageLoader label="Redirecting to your workspace..." />;
  }

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.permission || hasPermission(item.permission)),
  })).filter((group) => group.items.length > 0);

  const breadcrumbs = buildBreadcrumbs(pathname);
  const initials = getInitials(user.name);
  const appVersion = process.env.NEXT_PUBLIC_APP_VERSION ?? "";
  const appEnv = process.env.NEXT_PUBLIC_APP_ENV ?? process.env.NODE_ENV ?? "";
  const showEnv = Boolean(appEnv && appEnv !== "production");

  const renderNavContent = (isCollapsed: boolean) => (
    <nav aria-label="Superadmin navigation" className="flex-1 space-y-4 overflow-y-auto p-3">
      {visibleGroups.map((group) => (
        <div key={group.label} className="space-y-1">
          {!isCollapsed ? (
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {group.label}
            </p>
          ) : (
            <div className="mx-3 border-t border-border/60" aria-hidden="true" />
          )}
          <div className="space-y-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              const effectivePath = pendingHref ?? pathname;
              const active =
                item.href === "/superadmin"
                  ? effectivePath === item.href
                  : effectivePath === item.href || effectivePath.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    if (item.href !== pathname) setPendingHref(item.href);
                  }}
                  title={isCollapsed ? item.label : undefined}
                  aria-label={isCollapsed ? item.label : undefined}
                  className={`group relative flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
                    isCollapsed ? "justify-center px-0" : ""
                  } ${
                    active
                      ? "bg-accent-surface font-semibold text-primary-text"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-primary"
                    />
                  ) : null}
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {!isCollapsed ? <span className="truncate">{item.label}</span> : null}
                  {isCollapsed ? (
                    <span
                      role="tooltip"
                      className="pointer-events-none absolute left-full z-40 ml-2 hidden whitespace-nowrap rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground shadow-md group-hover:block group-focus-visible:block"
                    >
                      {item.label}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  const renderSidebarFooter = (isCollapsed: boolean) => (
    <div ref={sidebarMenuRef} className="relative border-t border-border p-3">
      {sidebarMenuOpen ? (
        <div
          role="menu"
          className="absolute bottom-full left-3 right-3 z-40 mb-2 min-w-52 rounded-2xl border border-border bg-card p-2 shadow-lg"
        >
          <div className="border-b border-border px-3 py-2">
            <p className="truncate text-sm font-semibold text-foreground">{user.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={handleLogout}
            className="mt-1 flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-destructive transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Log out</span>
          </button>
        </div>
      ) : null}
      <button
        type="button"
        onClick={() => setSidebarMenuOpen((prev) => !prev)}
        aria-expanded={sidebarMenuOpen}
        aria-haspopup="menu"
        title={isCollapsed ? `${user.name} — Account menu` : undefined}
        className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
          isCollapsed ? "justify-center px-0" : ""
        }`}
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-surface text-xs font-semibold text-primary-text">
          {initials}
        </span>
        {!isCollapsed ? (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-foreground">
                {user.name}
              </span>
              <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
            </span>
            <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </>
        ) : null}
      </button>
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-border bg-card transition-[width] duration-150 motion-reduce:transition-none md:sticky md:top-0 md:flex md:h-dvh md:flex-col ${
          collapsed ? "w-[72px]" : "w-64"
        }`}
      >
        <div
          className={`flex h-16 items-center border-b border-border px-3 ${
            collapsed ? "justify-center" : "justify-between px-4"
          }`}
        >
          {!collapsed ? (
            <Link
              href="/superadmin"
              className="flex min-h-11 items-center gap-2.5 rounded-lg px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <img
                src="/brand/qveyra-mark.png"
                alt=""
                width={24}
                height={24}
                aria-hidden="true"
                className="h-6 w-6 shrink-0 object-contain"
              />
              <span className="font-heading text-base font-bold tracking-tight text-foreground">
                Qveyra
              </span>
            </Link>
          ) : null}
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {renderNavContent(collapsed)}
        {renderSidebarFooter(collapsed)}
      </aside>

      {/* Mobile drawer */}
      {drawerOpen ? (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Superadmin menu"
        >
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-card shadow-lg">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <Link
                href="/superadmin"
                className="flex min-h-11 items-center gap-2.5"
                onClick={() => setDrawerOpen(false)}
              >
                <img
                  src="/brand/qveyra-mark.png"
                  alt=""
                  width={24}
                  height={24}
                  aria-hidden="true"
                  className="h-6 w-6 shrink-0 object-contain"
                />
                <span className="font-heading text-base font-bold tracking-tight text-foreground">
                  Qveyra
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {renderNavContent(false)}
            {renderSidebarFooter(false)}
          </aside>
        </div>
      ) : null}

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky 64px Navbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-border bg-card px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none md:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
              {breadcrumbs.map((crumb, idx) => {
                const isCurrent = idx === breadcrumbs.length - 1;
                return (
                  <span
                    key={`${crumb.label}-${idx}`}
                    className={`min-w-0 items-center gap-1.5 ${isCurrent ? "flex" : "hidden sm:flex"}`}
                  >
                    {idx > 0 ? (
                      <ChevronRight
                        className="hidden h-3.5 w-3.5 shrink-0 text-muted-foreground sm:block"
                        aria-hidden="true"
                      />
                    ) : null}
                    {crumb.href ? (
                      <Link
                        href={crumb.href}
                        className="inline-flex min-h-11 items-center truncate font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                      >
                        {crumb.label}
                      </Link>
                    ) : (
                      <span className="truncate font-semibold text-foreground">{crumb.label}</span>
                    )}
                  </span>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open search and command palette"
              className="inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-border bg-background px-3 text-sm text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none sm:w-56 sm:justify-between"
            >
              <span className="flex items-center gap-2">
                <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Search...</span>
              </span>
              <kbd className="hidden rounded border border-border bg-card px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground sm:inline">
                Ctrl K
              </kbd>
            </button>

            <ThemeToggle />

            <div ref={navMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setNavMenuOpen((prev) => !prev)}
                aria-label="Account menu"
                aria-expanded={navMenuOpen}
                aria-haspopup="menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border bg-accent-surface text-xs font-semibold text-primary-text transition-colors duration-150 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              >
                {initials}
              </button>

              {navMenuOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 top-full z-40 mt-2 w-56 rounded-2xl border border-border bg-card p-2 shadow-lg"
                >
                  <div className="border-b border-border px-3 py-2">
                    <p className="truncate text-sm font-semibold text-foreground">{user.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="mt-1 flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-destructive transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                  >
                    <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Log out</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main
          key={pathname}
          className="flex-1 p-4 transition-opacity duration-150 motion-reduce:transition-none sm:p-6 md:p-8"
        >
          {children}
        </main>

        {/* Slim Footer */}
        <footer className="border-t border-border bg-card px-4 py-2 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <div className="flex flex-wrap items-center gap-3">
              <span>© {new Date().getFullYear()} Qveyra</span>
              {appVersion ? <span>v{appVersion}</span> : null}
              {showEnv ? (
                <span className="rounded-md border border-border bg-muted px-1.5 py-0.5 font-medium text-foreground">
                  {appEnv}
                </span>
              ) : null}
            </div>
            <Link
              href="/how-it-works"
              className="inline-flex min-h-11 items-center gap-1.5 font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            >
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Help / Docs</span>
            </Link>
          </div>
        </footer>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
