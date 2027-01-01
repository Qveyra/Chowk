"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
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
  onConfirm: () => unknown;
  title: string;
  description: string;
  confirmLabel?: string;
  confirmVariant?: "primary" | "danger";
  isPending?: boolean;
  requireText?: string;
  requireTextLabel?: string;
}) {
  const [typedText, setTypedText] = useState("");
  const [internalPending, setInternalPending] = useState(false);
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (!open) {
      setTypedText("");
      setInternalPending(false);
      inFlightRef.current = false;
    }
  }, [open]);

  const busy = isPending || internalPending;
  const confirmDisabled = busy || (Boolean(requireText) && typedText.trim() !== requireText);

  const handleConfirm = () => {
    if (confirmDisabled || inFlightRef.current) return;
    const result: unknown = onConfirm();
    if (result && typeof (result as PromiseLike<unknown>).then === "function") {
      inFlightRef.current = true;
      setInternalPending(true);
      Promise.resolve(result).finally(() => {
        inFlightRef.current = false;
        setInternalPending(false);
      });
    }
  };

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
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant={confirmVariant}
            onClick={handleConfirm}
            disabled={confirmDisabled}
            loading={busy}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

export function FormDialog({
  open,
  onClose,
  onSubmit,
  title,
  description,
  error,
  dirty = false,
  isPending = false,
  submitLabel = "Save",
  submitVariant = "primary",
  submitDisabled = false,
  maxWidth = "lg",
  children,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => unknown;
  title: string;
  description?: string;
  error?: string | null;
  dirty?: boolean;
  isPending?: boolean;
  submitLabel?: string;
  submitVariant?: "primary" | "danger";
  submitDisabled?: boolean;
  maxWidth?: "lg" | "2xl";
  children: ReactNode;
}) {
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [internalPending, setInternalPending] = useState(false);
  const inFlightRef = useRef(false);

  const busy = isPending || internalPending;

  useEffect(() => {
    if (!open) {
      setConfirmDiscard(false);
      setInternalPending(false);
      inFlightRef.current = false;
    }
  }, [open]);

  const requestClose = () => {
    if (busy) return;
    if (dirty) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (confirmDiscard) {
          setConfirmDiscard(false);
        } else if (dirty && !busy) {
          setConfirmDiscard(true);
        } else if (!busy) {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, confirmDiscard, dirty, onClose, open]);

  if (!open) return null;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || inFlightRef.current || submitDisabled) return;
    const result: unknown = onSubmit(event);
    if (result && typeof (result as PromiseLike<unknown>).then === "function") {
      inFlightRef.current = true;
      setInternalPending(true);
      Promise.resolve(result).finally(() => {
        inFlightRef.current = false;
        setInternalPending(false);
      });
    }
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      >
        <form
          onSubmit={handleSubmit}
          className={`flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-lg ${
            maxWidth === "2xl" ? "max-w-2xl" : "max-w-lg"
          }`}
        >
          <div className="flex items-start justify-between gap-3 border-b border-border px-6 py-4">
            <div className="space-y-0.5">
              <h2 className="font-heading text-lg font-semibold text-foreground">{title}</h2>
              {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
            </div>
            <Button
              type="button"
              variant="ghost"
              onClick={requestClose}
              disabled={busy}
              aria-label="Close dialog"
              className="min-w-11 shrink-0 p-0"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
            {error ? (
              <div
                role="alert"
                className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm font-medium text-destructive"
              >
                {error}
              </div>
            ) : null}
            {children}
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-border bg-card px-6 py-3">
            <Button type="button" variant="secondary" onClick={requestClose} disabled={busy}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={submitVariant}
              disabled={busy || submitDisabled}
              loading={busy}
            >
              {submitLabel}
            </Button>
          </div>
        </form>
      </div>

      <ConfirmDialog
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        onConfirm={() => {
          setConfirmDiscard(false);
          onClose();
        }}
        title="Discard changes?"
        description="You have unsaved changes in this dialog. Discard them and close?"
        confirmLabel="Discard"
        confirmVariant="danger"
      />
    </>
  );
}
