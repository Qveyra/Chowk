import type { ReactNode } from "react";

export function PageHeader({
  title,
  slug,
  badges,
  actions,
}: {
  title: string;
  slug?: string;
  badges?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-border pb-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-heading text-2xl font-bold text-foreground">{title}</h1>
          {badges}
        </div>
        {slug ? <p className="text-sm text-muted-foreground">/{slug}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
