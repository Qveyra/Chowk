"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import type { SelectOption } from "./select";

export function SearchableSelect({
  label,
  error,
  options,
  value,
  onChange,
  searchQuery,
  onSearchChange,
  isLoading = false,
  placeholder = "Select...",
  searchPlaceholder = "Search...",
  required = false,
  disabled = false,
  id,
}: {
  label?: string;
  error?: string;
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  isLoading?: boolean;
  placeholder?: string;
  searchPlaceholder?: string;
  required?: boolean;
  disabled?: boolean;
  id?: string;
}) {
  const generatedId = useId();
  const triggerId = id ?? generatedId;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => searchInputRef.current?.focus());
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onMouseDown);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onMouseDown);
    };
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [options.length, open]);

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      {label ? (
        <label htmlFor={triggerId} className="block text-sm font-medium text-foreground">
          {label}
          {required ? (
            <span className="ml-0.5 text-destructive" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}

      <button
        id={triggerId}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={error ? true : undefined}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex min-h-11 w-full items-center justify-between gap-2 rounded-[10px] border bg-card px-3.5 py-2 text-left text-base leading-6 text-foreground transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60 motion-reduce:transition-none md:min-h-10 ${
          error ? "border-destructive" : "border-input"
        }`}
      >
        <span className="min-w-0 flex-1 truncate">
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>

      {open ? (
        <div
          className="absolute left-0 right-0 top-full z-[60] mt-1.5 max-w-[calc(100vw-24px)] overflow-hidden rounded-xl border border-border bg-card shadow-lg"
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" && options.length > 0) {
              e.preventDefault();
              setActiveIndex((prev) => (prev + 1) % options.length);
            } else if (e.key === "ArrowUp" && options.length > 0) {
              e.preventDefault();
              setActiveIndex((prev) => (prev - 1 + options.length) % options.length);
            } else if (e.key === "Enter" && options[activeIndex]) {
              e.preventDefault();
              onChange(options[activeIndex].value);
              setOpen(false);
            }
          }}
        >
          <div className="flex items-center gap-2 border-b border-border px-3 py-2">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="min-h-8 w-full bg-transparent text-sm text-foreground placeholder:text-placeholder focus:outline-none"
            />
          </div>

          <ul role="listbox" className="max-h-56 overflow-y-auto p-1">
            {isLoading ? (
              <li className="px-3 py-2 text-xs text-muted-foreground">Searching...</li>
            ) : options.length === 0 ? (
              <li className="px-3 py-2 text-xs text-muted-foreground">No matches found</li>
            ) : (
              options.map((opt, idx) => {
                const selected = opt.value === value;
                const highlighted = idx === activeIndex;
                return (
                  <li key={opt.value || "__empty__"} role="option" aria-selected={selected}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`relative flex min-h-10 w-full items-center rounded-lg py-2 pl-8 pr-3 text-left text-sm transition-colors duration-150 focus-visible:outline-none motion-reduce:transition-none ${
                        highlighted
                          ? "bg-accent-surface text-primary-text"
                          : "text-foreground hover:bg-muted"
                      }`}
                    >
                      {selected ? (
                        <span className="absolute left-2.5 flex h-4 w-4 items-center justify-center">
                          <Check className="h-4 w-4 text-primary-text" aria-hidden="true" />
                        </span>
                      ) : null}
                      <span className="truncate">{opt.label}</span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      ) : null}

      {error ? <p className="text-xs font-medium text-destructive">{error}</p> : null}
    </div>
  );
}
