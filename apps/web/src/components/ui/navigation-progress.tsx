"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navigating, setNavigating] = useState(false);
  const [progress, setProgress] = useState(0);
  const pendingTargetRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const currentKey = `${pathname}?${searchParams.toString()}`;

  useEffect(() => {
    pendingTargetRef.current = null;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setProgress(100);
    const doneTimer = setTimeout(() => {
      setNavigating(false);
      setProgress(0);
    }, 150);
    return () => clearTimeout(doneTimer);
  }, [currentKey]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest<HTMLAnchorElement>("a[href]");
      if (!anchor) return;
      if (anchor.target === "_blank" || anchor.hasAttribute("download")) return;

      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
        return;
      }

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;

      const targetKey = `${url.pathname}${url.search}`;
      const nowKey = `${window.location.pathname}${window.location.search}`;
      if (targetKey === nowKey) {
        return;
      }

      if (pendingTargetRef.current === targetKey) {
        event.preventDefault();
        return;
      }

      pendingTargetRef.current = targetKey;
      setNavigating(true);
      setProgress(25);

      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setProgress((prev) => (prev >= 85 ? prev : prev + Math.max(2, (85 - prev) * 0.15)));
      }, 150);
    };

    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  if (!navigating && progress === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed left-0 right-0 top-0 z-[70] h-0.5 bg-transparent"
    >
      <div
        className="h-full bg-primary transition-[width,opacity] duration-150 motion-reduce:transition-none"
        style={{
          width: `${progress}%`,
          opacity: navigating || progress < 100 ? 1 : 0,
        }}
      />
    </div>
  );
}
