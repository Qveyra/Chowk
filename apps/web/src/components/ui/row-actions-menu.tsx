"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { MoreVertical } from "lucide-react";

export interface OverflowAction {
  label: string;
  onClick: () => void;
  destructive?: boolean;
  disabled?: boolean;
}

export function RowActionsMenu({
  children,
  overflowActions = [],
  menuLabel = "More actions",
}: {
  children?: ReactNode;
  overflowActions?: OverflowAction[];
  menuLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onMouseDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onMouseDown);
    };
  }, [open]);

  const visibleOverflow = overflowActions.filter((a) => !a.disabled);

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {children}
      {visibleOverflow.length > 0 ? (
        <div ref={menuRef} className="relative">
          <button
            type="button"
            aria-label={menuLabel}
            aria-expanded={open}
            aria-haspopup="menu"
            onClick={() => setOpen((prev) => !prev)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none sm:min-h-9 sm:min-w-9"
          >
            <MoreVertical className="h-4 w-4" aria-hidden="true" />
          </button>

          {open ? (
            <div
              role="menu"
              className="absolute right-0 top-full z-30 mt-1 min-w-36 rounded-xl border border-border bg-card p-1.5 shadow-lg"
            >
              {visibleOverflow.map((action) => (
                <button
                  key={action.label}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    action.onClick();
                  }}
                  className={`flex min-h-11 w-full items-center rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none sm:min-h-9 ${
                    action.destructive ? "text-destructive" : "text-foreground"
                  }`}
                >
                  {action.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
