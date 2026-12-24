import { ToggledSection } from "./toggled-section.tsx";

import type { TmdbTrendingTimeWindow } from "#app/_types/__generated__/graphql.ts";
import type { ToggleOption } from "#components/animated-toggle/animated-toggle.tsx";
import type { Route } from "next";
import type { ReactNode } from "react";

const trendingTimeOptions = [
  {
    label: "Today",
    value: "day",
  },
  {
    label: "This Week",
    value: "week",
  },
] as const satisfies readonly ToggleOption<TmdbTrendingTimeWindow>[];

interface TrendingTimeWindowSectionProps {
  title: string;
  viewAllHref: Route;
  slots: Record<TmdbTrendingTimeWindow, ReactNode>;
}

/** What's trending, today or this week. */
export function TrendingTimeWindowSection({
  title,
  viewAllHref,
  slots,
}: TrendingTimeWindowSectionProps) {
  return (
    <ToggledSection
      title={title}
      options={trendingTimeOptions}
      slots={slots}
      viewAllHrefs={{ day: viewAllHref, week: viewAllHref }}
    />
  );
}
