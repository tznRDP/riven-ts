import { cn } from "cn";
import { Fragment } from "react";

import { Checkbox } from "#components/_ui/checkbox.tsx";
import { Label } from "#components/_ui/label.tsx";
import { getTypeStyle } from "#components/calendar/utilities/get-type-style.ts";

import type {
  CalendarItemType,
  FilterOption,
} from "#components/calendar/types.d.ts";

export interface TypeFilterChipsProps {
  options: readonly FilterOption[];
  filters: Record<CalendarItemType, boolean>;
  onChange: (filters: Record<CalendarItemType, boolean>) => void;
  className?: string;
}

/**
 * Checkbox chips for showing or hiding calendar items by media type, with a
 * line between movies and what's part of shows.
 */
export function TypeFilterChips({
  options,
  filters,
  onChange,
  className,
}: TypeFilterChipsProps) {
  return (
    <section className={cn("flex flex-wrap items-center gap-2", className)}>
      {options.map(({ icon: Icon, id, label, type }) => {
        const isSelected = filters[type];
        const style = getTypeStyle(type);

        return (
          <Fragment key={id}>
            <Label
              htmlFor={id}
              className={cn(
                `
                  flex cursor-pointer items-center gap-2 rounded-md border
                  border-border bg-card/50 px-3 py-2 text-sm font-medium
                  transition-colors
                  hover:bg-accent/50
                `,
                isSelected && "border-primary/40 bg-primary/10 text-foreground",
                !isSelected && "text-muted-foreground",
              )}
            >
              <Checkbox
                id={id}
                checked={isSelected}
                className="size-4"
                onCheckedChange={(checked) => {
                  onChange({
                    ...filters,
                    [type]: Boolean(checked),
                  });
                }}
              />
              <Icon className={cn("size-4", style.icon)} />
              {label}
            </Label>
            {type === "movie" && (
              <div
                className="
                  mx-1.5 hidden h-6 w-px bg-foreground/25
                  md:block
                "
              />
            )}
          </Fragment>
        );
      })}
    </section>
  );
}
