"use client";

import { useRef, useState, type ButtonHTMLAttributes, type MouseEvent } from "react";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "danger"
  | "ghost"
  | "gs-primary"
  | "gs-secondary"
  | "gs-outline"
  | "gs-ghost";

export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-foreground hover:bg-primary-hover border-transparent",
  secondary: "bg-card text-foreground border-input hover:bg-muted",
  danger: "bg-destructive text-white border-transparent hover:opacity-90",
  ghost: "bg-transparent text-foreground border-transparent hover:bg-muted",
  "gs-primary": "bg-primary text-primary-foreground hover:bg-primary-hover border-transparent",
  "gs-secondary": "bg-card text-foreground border-border hover:bg-muted",
  "gs-outline": "bg-transparent text-primary-text border-primary hover:bg-accent-surface",
  "gs-ghost": "bg-transparent text-foreground border-transparent hover:bg-muted",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3 py-1.5 text-xs rounded-xl",
  md: "min-h-11 px-4 py-2 text-sm rounded-xl",
  lg: "min-h-12 px-6 py-2.5 text-base rounded-xl",
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  className = "",
  type = "button",
  disabled,
  onClick,
  children,
  ...props
}: ButtonProps) {
  const inFlightRef = useRef(false);
  const [internalLoading, setInternalLoading] = useState(false);

  const isBusy = loading || internalLoading;

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (disabled || isBusy || inFlightRef.current) {
      event.preventDefault();
      return;
    }
    if (!onClick) return;

    const result: unknown = onClick(event);
    if (result && typeof (result as PromiseLike<unknown>).then === "function") {
      inFlightRef.current = true;
      setInternalLoading(true);
      Promise.resolve(result).finally(() => {
        inFlightRef.current = false;
        setInternalLoading(false);
      });
    }
  };

  return (
    <button
      type={type}
      disabled={disabled || isBusy}
      aria-busy={isBusy || undefined}
      onClick={handleClick}
      className={`relative inline-flex items-center justify-center gap-2 border font-medium transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 motion-reduce:transition-none motion-reduce:active:scale-100 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    >
      <span className={`inline-flex items-center gap-2 ${isBusy ? "invisible" : ""}`}>
        {children}
      </span>
      {isBusy ? (
        <span className="absolute inset-0 inline-flex items-center justify-center">
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        </span>
      ) : null}
    </button>
  );
}
