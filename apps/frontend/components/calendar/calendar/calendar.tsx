"use client";

import { ChevronLeft, ChevronRight, Film, Tv } from "lucide-react";
import { DateTime } from "luxon";
import { useMemo, useState } from "react";
import { useMedia } from "react-use";

import { Button } from "#components/_ui/button.tsx";
import { CalendarDayCell } from "#components/calendar/calendar-day-cell/calendar-day-cell.tsx";
import { CalendarMobileDayCard } from "#components/calendar/calendar-mobile-day-card/calendar-mobile-day-card.tsx";
import { TypeFilterChips } from "#components/calendar/type-filter-chips/type-filter-chips.tsx";
import { toDayEntries } from "#components/calendar/utilities/to-day-entries.ts";

import { useCalendar } from "./use-calendar.ts";

import type {
  CalendarItemType,
  EntertainmentItemData,
} from "#components/calendar/types.d.ts";
import type { CalendarMonth } from "./use-calendar.ts";

export interface CalendarProps {
  items: EntertainmentItemData[];
  /** The month in the page's address. Defaults to the current month. */
  month?: CalendarMonth;
}

/**
 * Monthly release calendar with type filters. Shows a grid on desktop and a
 * list of day cards on mobile.
 */
export function Calendar({ items, month }: CalendarProps) {
  const {
    dayNames,
    selectedMonth,
    goToMonth,
    currentMonthDays,
    isToday,
    isCurrentMonth,
    resetToToday,
  } = useCalendar(month);

  const shouldRenderMobileCalendar = useMedia("(max-width: 768px)", false);

  const filterOptions = [
    { id: "movies", label: "Movies", type: "movie", icon: Film },
    { id: "shows", label: "Shows", type: "show", icon: Tv },
    { id: "seasons", label: "Seasons", type: "season", icon: Tv },
    { id: "episodes", label: "Episodes", type: "episode", icon: Tv },
    { id: "specials", label: "Specials", type: "special", icon: Tv },
  ] as const;

  const [selectedFilters, setSelectedFilters] = useState(
    Object.fromEntries(filterOptions.map(({ type }) => [type, true])) as Record<
      CalendarItemType,
      boolean
    >,
  );

  const itemsByDay = useMemo(() => {
    const result: Record<string, EntertainmentItemData[]> = {};

    for (const item of items) {
      if (!item.releaseDate) {
        continue;
      }

      const dateKey = DateTime.fromISO(item.releaseDate).startOf("day").toISO();
      const dayItems = (result[dateKey] ??= []);

      dayItems.push(item);
    }

    return result;
  }, [items]);

  const calendarDays = currentMonthDays.map((interval) => {
    const dateKey = interval.start.toISO();

    return {
      date: interval.start,
      isCurrentMonth: isCurrentMonth(interval.start),
      items: toDayEntries(itemsByDay[dateKey] ?? [], selectedFilters),
      dateKey,
    };
  });

  function renderMobileCalendar() {
    const visibleMonthDays = calendarDays.filter(
      (day) => day.isCurrentMonth && day.items.length > 0,
    );

    if (visibleMonthDays.length === 0) {
      return (
        <div
          className="
            rounded-md border border-dashed border-border bg-background/40 p-8
            text-center text-muted-foreground
          "
        >
          No releases match the current filters for this month.
        </div>
      );
    }

    return (
      <ul className="space-y-2">
        {visibleMonthDays.map((day) => (
          <CalendarMobileDayCard
            key={day.dateKey}
            day={day}
            isToday={isToday(day.date)}
          />
        ))}
      </ul>
    );
  }

  function renderDesktopCalendar() {
    return (
      <div
        className="
          grid grid-cols-7 gap-px overflow-hidden rounded-md border
          border-border/70 bg-border/70
        "
      >
        {dayNames.map((day) => (
          <div
            key={day}
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
            role="columnheader"
            className="
              bg-muted/40 px-3 py-2 text-center text-xs font-bold
              text-muted-foreground uppercase
            "
          >
            {day}
          </div>
        ))}
        {calendarDays.map((day) => (
          <CalendarDayCell
            key={day.dateKey}
            day={day}
            isToday={isToday(day.date)}
          />
        ))}
      </div>
    );
  }

  return (
    <>
      <header
        className="
          @container/header flex flex-wrap items-center gap-2 border-b
          border-border/60 pb-5
          md:justify-between md:gap-x-8 md:gap-y-4
        "
      >
        <h1
          className="
            w-full truncate pb-2 text-3xl font-bold tracking-tight
            md:w-auto md:pb-0
          "
        >
          {selectedMonth.toFormat("LLLL yyyy")}
        </h1>
        <div
          className="
            mr-2 flex items-center gap-2
            md:mr-0
            @[70rem]/header:order-last
          "
        >
          <Button type="button" variant="outline" onClick={resetToToday}>
            Today
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Previous month"
            onClick={() => {
              goToMonth(selectedMonth.minus({ months: 1 }));
            }}
            type="button"
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Next month"
            onClick={() => {
              goToMonth(selectedMonth.plus({ months: 1 }));
            }}
            type="button"
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
        {/* On a phone, the filters start on the same line as the buttons */}
        <TypeFilterChips
          className="
            contents
            md:flex md:w-full
            @[70rem]/header:mr-auto @[70rem]/header:w-auto
          "
          options={filterOptions}
          filters={selectedFilters}
          onChange={setSelectedFilters}
        />
      </header>
      <section
        role="grid"
        className="
          overflow-hidden rounded-md border border-border/60 bg-card/30
        "
      >
        <div
          className="
            p-2
            md:p-3
          "
        >
          {shouldRenderMobileCalendar
            ? renderMobileCalendar()
            : renderDesktopCalendar()}
        </div>
      </section>
    </>
  );
}
