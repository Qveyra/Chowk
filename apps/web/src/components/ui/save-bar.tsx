"use client";

import { useEffect } from "react";
import { Button } from "./button";

export function SaveBar({
  dirty,
  isPending = false,
  onSave,
  onDiscard,
  saveLabel = "Save changes",
}: {
  dirty: boolean;
  isPending?: boolean;
  onSave?: () => void;
  onDiscard: () => void;
  saveLabel?: string;
}) {
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  if (!dirty) return null;

  return (
    <div
      role="region"
      aria-label="Unsaved changes"
      className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-lg"
    >
      <p className="text-sm font-medium text-foreground">You have unsaved changes.</p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={isPending}
          onClick={onDiscard}
          className="min-h-11 rounded-xl px-4 py-2 text-sm"
        >
          Discard
        </Button>
        <Button
          type={onSave ? "button" : "submit"}
          disabled={isPending}
          onClick={onSave}
          className="min-h-11 rounded-xl px-4 py-2 text-sm"
        >
          {isPending ? "Saving..." : saveLabel}
        </Button>
      </div>
    </div>
  );
}
