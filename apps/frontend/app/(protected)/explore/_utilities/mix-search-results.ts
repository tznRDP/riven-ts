import type { ExploreItem } from "./explore-items.ts";

interface SearchResults {
  query: string;
  /** Movies and shows, the best matches first. */
  titles: readonly ExploreItem[];
  /** People, each with how many results go before them. */
  people: readonly { position: number; item: ExploreItem }[];
  studios: readonly ExploreItem[];
}

const isCalled = (name: string) => (item: ExploreItem) =>
  item.title.localeCompare(name, "en", { sensitivity: "base" }) === 0;

/**
 * Puts everything a search found in one list. People go back where TMDB had
 * them between the movies and shows. It searches studios on their own, so they
 * go last, apart from one called exactly what was typed: that's likely what
 * was meant, so only titles and people with that same name go before it.
 */
export function mixSearchResults({
  query,
  titles,
  people,
  studios,
}: SearchResults) {
  const results = [...titles];

  // In TMDB's order, so everyone before a person is back already
  for (const { position, item } of people) {
    results.splice(position, 0, item);
  }

  const isExact = isCalled(query);
  const firstOther = results.findIndex((item) => !isExact(item));

  results.splice(
    firstOther === -1 ? results.length : firstOther,
    0,
    ...studios.filter((studio) => isExact(studio)),
  );

  return [...results, ...studios.filter((studio) => !isExact(studio))];
}
