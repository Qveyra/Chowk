"use client";

import { useEffect, useState } from "react";

export function PageLoader({
  label = "Loading...",
  fullScreen = true,
  delayMs = 0,
}: {
  label?: string;
  fullScreen?: boolean;
  delayMs?: number;
}) {
  const [visible, setVisible] = useState(delayMs <= 0);

  useEffect(() => {
    if (delayMs <= 0) {
      setVisible(true);
      return;
    }
    const timer = setTimeout(() => setVisible(true), delayMs);
    return () => clearTimeout(timer);
  }, [delayMs]);

  if (!visible) {
    return (
      <div
        className={fullScreen ? "min-h-dvh bg-background" : "min-h-[60dvh] bg-background"}
        aria-busy="true"
      />
    );
  }

  return (
    <div
      className={`flex flex-col items-center justify-center bg-background p-4 transition-opacity duration-150 motion-reduce:transition-none ${
        fullScreen ? "min-h-dvh" : "min-h-[60dvh]"
      }`}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-card shadow-sm">
          <img
            src="/brand/qveyra-mark.png"
            alt=""
            width={28}
            height={28}
            aria-hidden="true"
            className="h-7 w-7 object-contain"
          />
          <span
            aria-hidden="true"
            className="absolute -inset-1 animate-spin rounded-[18px] border-2 border-transparent border-t-primary"
          />
        </div>
        <div className="space-y-1">
          <p className="font-heading text-sm font-semibold tracking-tight text-foreground">
            Qveyra
          </p>
          <p className="text-sm text-muted-foreground">{label}</p>
        </div>
      </div>
    </div>
  );
}
