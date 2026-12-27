import { z } from "zod";

import { lenient } from "../../_utilities/lenient.ts";
import { TitleType } from "../../_utilities/title-types.ts";

import type { ToggleOption } from "#components/animated-toggle/animated-toggle.tsx";
import type { Route } from "next";

const TrendingTimeWindow = z.enum(["day", "week"]);

export const trendingTimeOptions = [
  { label: "Today", value: "day" },
  { label: "This Week", value: "week" },
] as const satisfies readonly ToggleOption<
  z.infer<typeof TrendingTimeWindow>
>[];

/** The lists behind Home's View All buttons, by their name in the address. */
export const titleLists = {
  trending: { title: "Trending" },
  popular: { title: "Popular" },
  upcoming: { title: "Upcoming" },
} as const;

export type TitleListName = keyof typeof titleLists;

export const isTitleListName = (name: string): name is TitleListName =>
  Object.hasOwn(titleLists, name);

/** What a list's address says to show. Anything it doesn't know shows as if it was left out. */
export const TitleListSearchParams = z.object({
  type: lenient(TitleType, "all"),
  time: lenient(TrendingTimeWindow, "day"),
});

export type TitleListSearchParams = z.infer<typeof TitleListSearchParams>;

/** The address of a list. What a list opens with is left out of it. */
export function toListAddress(
  list: TitleListName,
  { type = "all", time = "day" }: Partial<TitleListSearchParams> = {},
) {
  const params = new URLSearchParams({
    ...(type !== "all" && { type }),
    ...(time !== "day" && { time }),
  }).toString();

  return (params ? `/lists/${list}?${params}` : `/lists/${list}`) as Route;
}
