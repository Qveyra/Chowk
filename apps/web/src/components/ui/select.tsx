"use client";

import { useId } from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

const EMPTY_SENTINEL = "__CHOWK_EMPTY__";

function toRadixValue(value: string): string {
  return value === "" ? EMPTY_SENTINEL : value;
}

function fromRadixValue(value: string): string {
  return value === EMPTY_SENTINEL ? "" : value;
}

export interface SelectProps {
  label?: string;
  error?: string;
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (event: { target: { value: string } }) => void;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  id?: string;
  name?: string;
  className?: string;
  "aria-label"?: string;
}

export function Select({
  label,
  error,
  options,
  value,
  defaultValue,
  onChange,
  onValueChange,
  disabled,
  required,
  placeholder = "Select...",
  id,
  name,
  className = "",
  "aria-label": ariaLabel,
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  const handleValueChange = (nextRaw: string) => {
    const next = fromRadixValue(nextRaw);
    onValueChange?.(next);
    onChange?.({ target: { value: next } });
  };

  return (
    <div className="space-y-1.5">
      {label ? (
        <label htmlFor={selectId} className="block text-sm font-medium text-foreground">
          {label}
          {required ? (
            <span className="ml-0.5 text-destructive" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}

      <SelectPrimitive.Root
        value={value !== undefined ? toRadixValue(value) : undefined}
        defaultValue={defaultValue !== undefined ? toRadixValue(defaultValue) : undefined}
        onValueChange={handleValueChange}
        disabled={disabled}
        required={required}
        name={name}
      >
        <SelectPrimitive.Trigger
          id={selectId}
          aria-label={ariaLabel}
          aria-invalid={error ? true : undefined}
          className={`inline-flex min-h-11 w-full items-center justify-between gap-2 rounded-[10px] border bg-card px-3.5 py-2 text-left text-base leading-6 text-foreground transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60 motion-reduce:transition-none md:min-h-10 ${
            error ? "border-destructive" : "border-input"
          } ${className}`}
        >
          <span className="min-w-0 flex-1 truncate">
            <SelectPrimitive.Value placeholder={placeholder} />
          </span>
          <SelectPrimitive.Icon asChild>
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>

        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={6}
            collisionPadding={12}
            className="z-[60] max-h-64 min-w-[var(--radix-select-trigger-width)] max-w-[calc(100vw-24px)] overflow-hidden rounded-xl border border-border bg-card text-foreground shadow-lg"
          >
            <SelectPrimitive.Viewport className="max-h-60 overflow-y-auto p-1">
              {options.map((opt) => (
                <SelectPrimitive.Item
                  key={toRadixValue(opt.value)}
                  value={toRadixValue(opt.value)}
                  disabled={opt.disabled}
                  className="relative flex min-h-10 cursor-pointer select-none items-center rounded-lg py-2 pl-8 pr-3 text-sm text-foreground outline-none data-[disabled]:pointer-events-none data-[highlighted]:bg-accent-surface data-[highlighted]:text-primary-text data-[disabled]:opacity-50"
                >
                  <span className="absolute left-2.5 flex h-4 w-4 items-center justify-center">
                    <SelectPrimitive.ItemIndicator>
                      <Check className="h-4 w-4 text-primary-text" aria-hidden="true" />
                    </SelectPrimitive.ItemIndicator>
                  </span>
                  <SelectPrimitive.ItemText>
                    <span className="block truncate">{opt.label}</span>
                  </SelectPrimitive.ItemText>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>

      {error ? <p className="text-xs font-medium text-destructive">{error}</p> : null}
    </div>
  );
}
