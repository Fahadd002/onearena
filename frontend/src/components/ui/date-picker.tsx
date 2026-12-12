"use client";

import { useState } from "react";
import { format, parse } from "date-fns";
import { CalendarDays, ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { formatDate } from "@/lib/time-utils";

interface DatePickerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  min?: string;
  className?: string;
  showIcon?: boolean;
  id?: string;
  ariaLabel?: string;
}

export function DatePicker({
  value,
  onChange,
  placeholder = "Pick a date",
  min,
  className,
  showIcon = true,
  id,
  ariaLabel,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const selectedDate = value ? parse(value, "yyyy-MM-dd", new Date()) : undefined;
  const displayValue = value ? formatDate(value) : "";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          aria-label={ariaLabel}
          data-empty={!value}
          className={cn(
            "group relative inline-flex h-9 w-fit max-w-full items-center gap-1 rounded-md border border-border/70 bg-surface-input text-left text-sm shadow-xs outline-none",
            "transition-all duration-200 ease-out",
            "hover:border-primary/35 hover:bg-surface-interactive/60",
            "data-[state=open]:border-primary/45 data-[state=open]:bg-surface-interactive/60 data-[state=open]:shadow-[var(--shadow-glow)]",
            "disabled:cursor-not-allowed disabled:opacity-50",
            className,
          )}
        >
          {showIcon ? (
            <span
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-md transition-all duration-200",
                value || open
                  ? "bg-[image:var(--gradient-pitch)] text-primary-foreground shadow-sm"
                  : "bg-primary/10 text-primary group-hover:bg-primary/15",
              )}
            >
              <CalendarDays className="size-6" />
            </span>
          ) : null}
          <span
            className={cn(
              "truncate font-medium transition-colors",
              displayValue ? "text-foreground" : "text-muted-foreground/60",
            )}
          >
            {displayValue || placeholder}
          </span>
          <span
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-md transition-all duration-200",
              open
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground group-hover:bg-primary/10 group-hover:text-primary",
            )}
          >
            <ChevronDown
              className={cn(
                "size-4 transition-transform duration-200 ease-out",
                open && "rotate-180",
              )}
            />
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side="bottom"
        sideOffset={8}
        collisionPadding={12}
        className={cn(
          "z-50 w-auto max-w-[calc(100vw-1.5rem)] overflow-auto rounded-md border-border/70 bg-popover/95 p-0 shadow-[var(--shadow-elevated)] backdrop-blur-xl",
          "data-[state=open]:animate-in data-[state=closed]:animate-out",
          "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
          "data-[state=closed]:zoom-out-[0.97] data-[state=open]:zoom-in-[0.97]",
          "data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2",
        )}
      >
        <div className="h-px w-full bg-[image:var(--gradient-pitch)] opacity-70" />
        <Calendar
          mode="single"
          selected={selectedDate}
          defaultMonth={selectedDate}
          onSelect={(selected) => {
            if (selected) {
              onChange(format(selected, "yyyy-MM-dd"));
              setOpen(false);
            }
          }}
          disabled={min ? (d) => d < parse(min, "yyyy-MM-dd", new Date()) : undefined}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  );
}

