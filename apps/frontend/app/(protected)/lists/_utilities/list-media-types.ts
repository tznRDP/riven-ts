import type { TopLevelMediaItemType } from "#app/_types/__generated__/graphql.ts";

/** What each `[type]` in a genre's address lists, and what the page calls it. */
const listMediaTypes: Partial<
  Record<string, { type: TopLevelMediaItemType; label: string }>
> = {
  movies: { type: "movie", label: "Movies" },
  shows: { type: "show", label: "Shows" },
};

export const findListMediaType = (segment: string) => listMediaTypes[segment];

/** The address of the list of a genre's movies or shows. */
export const toGenreAddress = (type: TopLevelMediaItemType, genreId: string) =>
  type === "movie"
    ? (`/lists/genres/movies/${genreId}` as const)
    : (`/lists/genres/shows/${genreId}` as const);
