import type { TopLevelMediaItemType } from "#app/_types/__generated__/graphql.ts";

/** What each `[type]` in a list's URL lists, and what the page calls it. */
const listMediaTypes: Partial<
  Record<string, { type: TopLevelMediaItemType; label: string }>
> = {
  movies: { type: "movie", label: "Movies" },
  shows: { type: "show", label: "Shows" },
};

export const findListMediaType = (segment: string) => listMediaTypes[segment];
