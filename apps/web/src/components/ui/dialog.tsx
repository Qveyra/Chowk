"use client";

import { useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "./button";
import { Input } from "./input";

export function Dialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-card p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-heading text-lg font-semibold text-foreground">{title}</h2>
          <Button
            variant="ghost"
            onClick={onClose}
            aria-label="Close dialog"
            className="min-h-11 min-w-11 rounded-xl p-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  confirmVariant = "danger",
  isPending = false,
  requireText,
  requireTextLabel,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  confirmVariant?: "primary" | "danger";
  isPending?: boolean;
  requireText?: string;
  requireTextLabel?: string;
}) {
  const [typedText, setTypedText] = useState("");

  useEffect(() => {
    if (!open) setTypedText("");
  }, [open]);

  const confirmDisabled = isPending || (Boolean(requireText) && typedText.trim() !== requireText);

  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <div className="space-y-5">
        <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
        {requireText ? (
          <Input
            label={requireTextLabel ?? `Type "${requireText}" to confirm`}
            value={typedText}
            onChange={(e) => setTypedText(e.target.value)}
            placeholder={requireText}
            autoComplete="off"
          />
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={isPending}
            className="min-h-11 rounded-xl px-4 py-2 text-sm"
          >
            Cancel
          </Button>
          <Button
            variant={confirmVariant}
            onClick={onConfirm}
            disabled={confirmDisabled}
            className="min-h-11 rounded-xl px-4 py-2 text-sm"
          >
            {isPending ? "Working..." : confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
