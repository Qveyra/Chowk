"use client";

import { useEffect, useId, useState } from "react";

export interface LocalizedFieldProps {
  label: string;
  enValue: string;
  neValue: string;
  onEnChange: (value: string) => void;
  onNeChange: (value: string) => void;
  enableNepali?: boolean;
  multiline?: boolean;
  required?: boolean;
  id?: string;
  placeholderEn?: string;
  placeholderNe?: string;
  errorEn?: string;
  errorNe?: string;
  hint?: string;
}

export function LocalizedField({
  label,
  enValue,
  neValue,
  onEnChange,
  onNeChange,
  enableNepali = true,
  multiline = false,
  required = false,
  id,
  placeholderEn,
  placeholderNe,
  errorEn,
  errorNe,
  hint,
}: LocalizedFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const [lang, setLang] = useState<"en" | "ne">("en");

  useEffect(() => {
    if (!enableNepali && lang === "ne") {
      setLang("en");
    }
  }, [enableNepali, lang]);

  const activeLang = enableNepali ? lang : "en";
  const activeValue = activeLang === "en" ? enValue : neValue;
  const activeError = activeLang === "en" ? errorEn : errorNe;
  const activePlaceholder = activeLang === "en" ? placeholderEn : placeholderNe;

  const controlClass = `w-full rounded-[10px] border bg-card px-3.5 py-2 text-base text-foreground placeholder:text-placeholder focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
    activeError ? "border-destructive" : "border-input"
  }`;

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={fieldId} className="block text-sm font-medium text-foreground">
          {label}
          {required ? (
            <span className="ml-0.5 text-destructive" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>

        {enableNepali ? (
          <div
            role="tablist"
            aria-label={`${label} language`}
            className="inline-flex rounded-lg border border-border bg-muted p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeLang === "en"}
              onClick={() => setLang("en")}
              className={`inline-flex min-h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
                activeLang === "en"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span>EN</span>
              {errorEn ? (
                <span className="h-1.5 w-1.5 rounded-full bg-destructive" aria-hidden="true" />
              ) : null}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeLang === "ne"}
              onClick={() => setLang("ne")}
              className={`inline-flex min-h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
                activeLang === "ne"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span>NE</span>
              {errorNe ? (
                <span className="h-1.5 w-1.5 rounded-full bg-destructive" aria-hidden="true" />
              ) : null}
            </button>
          </div>
        ) : null}
      </div>

      {multiline ? (
        <textarea
          id={fieldId}
          rows={3}
          required={required && activeLang === "en"}
          value={activeValue}
          placeholder={activePlaceholder}
          onChange={(e) =>
            activeLang === "en" ? onEnChange(e.target.value) : onNeChange(e.target.value)
          }
          aria-invalid={activeError ? true : undefined}
          className={`${controlClass} min-h-24`}
        />
      ) : (
        <input
          id={fieldId}
          type="text"
          required={required && activeLang === "en"}
          value={activeValue}
          placeholder={activePlaceholder}
          onChange={(e) =>
            activeLang === "en" ? onEnChange(e.target.value) : onNeChange(e.target.value)
          }
          aria-invalid={activeError ? true : undefined}
          className={`${controlClass} min-h-11 md:min-h-10`}
        />
      )}

      {activeError ? (
        <p className="text-xs font-medium text-destructive">{activeError}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
