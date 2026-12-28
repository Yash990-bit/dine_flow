"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface CustomSelectOption {
  value: string;
  label: string;
  hint?: string;
}

interface CustomSelectProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  options: CustomSelectOption[];
  placeholder?: string;
}

export function CustomSelect({
  id,
  value,
  onChange,
  options,
  placeholder = "Select an option",
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = options.find((opt) => opt.value === value);

  useEffect(() => {
    if (!open) return;
    function onClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex h-9 w-full items-center justify-between gap-2 rounded-md border bg-background px-3 py-1 text-left text-sm shadow-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
          open
            ? "border-primary/60 shadow-[0_0_0_3px_rgba(196,98,45,0.12)]"
            : "border-input hover:border-foreground/30"
        }`}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          <span className="truncate text-foreground">
            {selected ? selected.label : placeholder}
          </span>
          {selected?.hint && (
            <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
              {selected.hint}
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
            open ? "rotate-180 text-primary" : ""
          }`}
        />
      </button>

      <div
        role="listbox"
        aria-labelledby={id}
        className={`absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-60 overflow-y-auto rounded-xl border border-border/90 bg-[#FFFEFC] p-1.5 shadow-[0_16px_40px_rgba(31,27,22,0.14)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] origin-top ${
          open
            ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
            : "pointer-events-none -translate-y-1.5 scale-[0.98] opacity-0"
        }`}
      >
        {options.map((opt) => {
          const isSelected = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              role="option"
              aria-selected={isSelected}
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors duration-150 ${
                isSelected
                  ? "bg-primary/10 font-medium text-foreground"
                  : "text-foreground/85 hover:bg-secondary/75 hover:text-foreground"
              }`}
            >
              <span className="flex min-w-0 items-center gap-2 truncate">
                <span className="truncate">{opt.label}</span>
                {opt.hint && (
                  <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                    {opt.hint}
                  </span>
                )}
              </span>
              {isSelected && (
                <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
