"use client";

import * as React from "react";
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { DayButton, DayPicker, getDefaultClassNames } from "react-day-picker";

import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/time-utils";

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  captionLayout = "dropdown",
  formatters,
  components,
  startMonth,
  endMonth,
  ...props
}: React.ComponentProps<typeof DayPicker> & {
  captionLayout?: "dropdown" | "label";
}) {
  const defaultClassNames = getDefaultClassNames();
  const today = React.useMemo(() => new Date(), []);
  const from = startMonth ?? new Date(1700, 0);
  const to = endMonth ?? new Date(today.getFullYear() + 100, 11);

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn(
        "group/calendar w-fit p-2.5 [--cell-size:2rem]",
        "bg-popover text-popover-foreground",
        className,
      )}
      captionLayout={captionLayout}
      startMonth={from}
      endMonth={to}
      formatters={{
        formatMonthDropdown: (date) => formatDate(date, { month: "short" }),
        ...formatters,
      }}
      classNames={{
        root: cn("w-fit select-none", defaultClassNames.root),
        months: cn("relative flex flex-col gap-4 md:flex-row", defaultClassNames.months),
        month: cn("flex w-full flex-col gap-3", defaultClassNames.month),
        nav: cn(
          "absolute inset-x-0 top-0 flex h-7 w-full items-center justify-between gap-1 px-0.5",
          defaultClassNames.nav,
        ),
        button_previous: cn(
          "group/nav inline-flex size-7 items-center justify-center rounded-md border border-border/60 bg-surface-input text-foreground shadow-xs",
          "transition-all duration-200 ease-out hover:-translate-x-0.5 hover:border-primary/40 hover:bg-primary/10 hover:text-primary hover:shadow-sm",
          "disabled:pointer-events-none disabled:opacity-40",
          defaultClassNames.button_previous,
        ),
        button_next: cn(
          "group/nav inline-flex size-7 items-center justify-center rounded-md border border-border/60 bg-surface-input text-foreground shadow-xs",
          "transition-all duration-200 ease-out hover:translate-x-0.5 hover:border-primary/40 hover:bg-primary/10 hover:text-primary hover:shadow-sm",
          "disabled:pointer-events-none disabled:opacity-40",
          defaultClassNames.button_next,
        ),
        month_caption: cn(
          "flex h-7 w-full items-center justify-center px-[calc(var(--cell-size)+0.25rem)]",
          defaultClassNames.month_caption,
        ),
        dropdowns: cn(
          "flex h-7 w-full items-center justify-center gap-1 font-sans text-xs font-medium",
          defaultClassNames.dropdowns,
        ),
        dropdown_root: cn(
          "relative h-7 rounded-md border border-border/60 bg-surface-input shadow-xs transition-all duration-200",
          defaultClassNames.dropdown_root,
        ),
        dropdown: cn(
          "absolute inset-0 h-7 cursor-pointer rounded-md bg-popover text-popover-foreground font-sans text-xs opacity-0",
          defaultClassNames.dropdown,
        ),
        caption_label: cn(
          "select-none font-sans font-medium text-foreground",
          captionLayout === "label"
            ? "text-xs"
            : "inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs transition-colors hover:bg-primary/8 [&>svg]:size-3 [&>svg]:text-muted-foreground [&>svg]:transition-transform [&>svg]:duration-200",
          defaultClassNames.caption_label,
        ),
        table: "w-full border-collapse border-spacing-0",
        weekdays: cn("flex pb-0.5", defaultClassNames.weekdays),
        weekday: cn(
          "flex-1 select-none py-0.5 text-center text-[0.625rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground/80",
          defaultClassNames.weekday,
        ),
        week: cn("mt-0.5 flex w-full gap-0.5", defaultClassNames.week),
        week_number_header: cn("w-(--cell-size) select-none", defaultClassNames.week_number_header),
        week_number: cn(
          "text-muted-foreground select-none text-[0.8rem]",
          defaultClassNames.week_number,
        ),
        day: cn(
          "group/day relative aspect-square h-full w-full select-none p-0 text-center",
          defaultClassNames.day,
        ),
        range_start: cn("rounded-l-md bg-primary/12", defaultClassNames.range_start),
        range_middle: cn("rounded-none bg-primary/8", defaultClassNames.range_middle),
        range_end: cn("rounded-r-md bg-primary/12", defaultClassNames.range_end),
        today: cn(defaultClassNames.today),
        outside: cn(defaultClassNames.outside),
        disabled: cn(defaultClassNames.disabled),
        hidden: cn("invisible", defaultClassNames.hidden),
        ...classNames,
      }}
      components={{
        Root: ({ className, rootRef, ...props }) => {
          return <div data-slot="calendar" ref={rootRef} className={cn(className)} {...props} />;
        },
        Chevron: ({ className, orientation, ...props }) => {
          if (orientation === "left") {
            return (
              <ChevronLeftIcon
                className={cn("size-4 transition-transform duration-200 group-hover/nav:-translate-x-px", className)}
                {...props}
              />
            );
          }
          if (orientation === "right") {
            return (
              <ChevronRightIcon
                className={cn("size-4 transition-transform duration-200 group-hover/nav:translate-x-px", className)}
                {...props}
              />
            );
          }
          return <ChevronDownIcon className={cn("size-4 text-muted-foreground", className)} {...props} />;
        },
        DayButton: CalendarDayButton,
        WeekNumber: ({ children, ...props }) => {
          return (
            <td {...props}>
              <div className="flex size-(--cell-size) items-center justify-center text-center text-xs text-muted-foreground">
                {children}
              </div>
            </td>
          );
        },
        ...components,
      }}
      {...props}
    />
  );
}

function CalendarDayButton({
  className,
  day,
  modifiers,
  children,
  ...props
}: React.ComponentProps<typeof DayButton>) {
  const defaultClassNames = getDefaultClassNames();
  const ref = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (modifiers["focused"]) ref.current?.focus();
  }, [modifiers]);

  const isSelected =
    modifiers["selected"] && !modifiers["range_start"] && !modifiers["range_end"] && !modifiers["range_middle"];
  const isRangeStart = modifiers["range_start"];
  const isRangeEnd = modifiers["range_end"];
  const isRangeMiddle = modifiers["range_middle"];
  const isFocused = modifiers["focused"];
  const isToday = modifiers["today"];
  const isOutside = modifiers["outside"];
  const isDisabled = modifiers["disabled"];
  const isEdge = isSelected || isRangeStart || isRangeEnd;

  return (
    <button
      ref={ref}
      type="button"
      data-day={formatDate(day.date, { month: "numeric", day: "numeric", year: "numeric" })}
      data-selected-single={isSelected}
      data-range-start={isRangeStart}
      data-range-end={isRangeEnd}
      data-range-middle={isRangeMiddle}
      disabled={isDisabled}
      className={cn(
        defaultClassNames.day,
        "relative isolate flex aspect-square h-full w-full min-w-(--cell-size) items-center justify-center rounded-md text-xs font-medium tabular-nums",
        "text-foreground outline-none transition-all duration-200 ease-out will-change-transform",
        !isDisabled && !isEdge && !isRangeMiddle && "hover:bg-primary/10 hover:text-primary active:scale-95",
        isToday && !isEdge && !isRangeMiddle && "font-semibold text-primary",
        isToday && !isEdge && !isRangeMiddle &&
          "after:pointer-events-none after:absolute after:bottom-[18%] after:left-1/2 after:h-1 after:w-1 after:-translate-x-1/2 after:rounded-full after:bg-primary after:content-['']",
        isOutside && "text-muted-foreground/45 hover:text-muted-foreground/70",
        isDisabled && "pointer-events-none text-muted-foreground/35",
        isRangeMiddle && "rounded-none bg-primary/10 text-foreground hover:bg-primary/15",
        isEdge &&
          "z-10 bg-[image:var(--gradient-pitch)] text-primary-foreground shadow-[var(--shadow-glow)] hover:brightness-110 active:scale-[0.97]",
        isRangeStart && !isRangeEnd && "rounded-l-md rounded-r-none",
        isRangeEnd && !isRangeStart && "rounded-l-none rounded-r-md",
        isFocused && !isEdge && "z-20 bg-primary/10 text-primary",
        className,
      )}
      {...props}
    >
      <span className="relative z-[1]">{children}</span>
    </button>
  );
}

export { Calendar, CalendarDayButton };
