"use client";

import type { ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { Card } from "./card";

export function FilterBar({
  columns = 4,
  hasActiveFilters = false,
  onClear,
  children,
}: {
  columns?: 2 | 3 | 4;
  hasActiveFilters?: boolean;
  onClear?: () => void;
  children: ReactNode;
}) {
  const gridCols =
    columns === 2
      ? "sm:grid-cols-2"
      : columns === 3
        ? "sm:grid-cols-2 lg:grid-cols-3"
        : "sm:grid-cols-2 lg:grid-cols-4";

  return (
    <Card className="space-y-3 p-4 sm:p-5">
      <div className={`grid grid-cols-1 gap-3 ${gridCols}`}>{children}</div>
      {hasActiveFilters && onClear ? (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClear}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none sm:min-h-9"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear filters</span>
          </button>
        </div>
      ) : null}
    </Card>
  );
}
