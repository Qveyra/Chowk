"use client";

import type { ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "./button";
import { Card } from "./card";
import { EmptyState } from "./empty-state";
import { PageLoader } from "./page-loader";
import { Pagination } from "./pagination";
import { Table } from "./table";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  render: (item: T) => ReactNode;
}

export function DataTable<T>({
  items,
  getKey,
  columns,
  renderMobileCard,
  isLoading,
  isError,
  onRetry,
  loadingLabel = "Loading...",
  errorTitle = "Could not load records.",
  emptyTitle,
  emptyDescription,
  emptyAction,
  page,
  totalPages,
  onPageChange,
}: {
  items: T[];
  getKey: (item: T) => string;
  columns: DataTableColumn<T>[];
  renderMobileCard: (item: T) => ReactNode;
  isLoading: boolean;
  isError?: boolean;
  onRetry?: () => void;
  loadingLabel?: string;
  errorTitle?: string;
  emptyTitle: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  page?: number;
  totalPages?: number;
  onPageChange?: (nextPage: number) => void;
}) {
  if (isLoading) {
    return <PageLoader label={loadingLabel} fullScreen={false} />;
  }

  if (isError) {
    return (
      <Card className="flex flex-col items-start gap-3 p-6">
        <p className="text-sm font-medium text-destructive">{errorTitle}</p>
        {onRetry ? (
          <Button
            variant="secondary"
            onClick={onRetry}
            className="min-h-11 rounded-xl px-4 py-2 text-sm"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Retry</span>
          </Button>
        ) : null}
      </Card>
    );
  }

  if (items.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />;
  }

  return (
    <div className="space-y-4">
      <div className="space-y-3 md:hidden">{items.map((item) => renderMobileCard(item))}</div>

      <div className="hidden md:block">
        <Table>
          <thead>
            <tr className="border-b border-border bg-muted/60 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-4 py-3 ${col.align === "right" ? "text-right" : ""}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((item) => (
              <tr
                key={getKey(item)}
                className="transition-colors duration-150 hover:bg-muted/40 motion-reduce:transition-none"
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`px-4 py-3 ${col.align === "right" ? "text-right" : ""}`}
                  >
                    {col.render(item)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </Table>
      </div>

      {page !== undefined && totalPages !== undefined && onPageChange ? (
        <Pagination page={page} totalPages={totalPages} onPageChange={onPageChange} />
      ) : null}
    </div>
  );
}
