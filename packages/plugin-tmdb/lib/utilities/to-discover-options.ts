import { DateTime } from "@repo/util-plugin-sdk/helpers/dates";

import type { TmdbDiscoverOptions } from "../datasource/tmdb.datasource.ts";
import type { TmdbDiscoverFilters } from "../schema/types/tmdb-discover-filters.input.ts";

const toTmdbDay = (date: DateTime) => date.toFormat("yyyy-MM-dd");

/** The first day something may have come out, if the filters set one. */
function releasedFrom({ isUpcoming, yearFrom }: TmdbDiscoverFilters) {
  if (isUpcoming) {
    return toTmdbDay(DateTime.now().plus({ days: 1 }));
  }

  return yearFrom ? `${yearFrom.toString()}-01-01` : undefined;
}

/** The last day something may have come out, if the filters set one. */
function releasedTo({ isUpcoming, yearTo, sort }: TmdbDiscoverFilters) {
  if (yearTo) {
    return `${yearTo.toString()}-12-31`;
  }

  // The newest would otherwise start with what's years away
  return sort === "newest" && !isUpcoming
    ? toTmdbDay(DateTime.now())
    : undefined;
}

/** What TMDB's discover lists are asked for, from the filters in our API. */
export const toDiscoverOptions = (
  filters: TmdbDiscoverFilters,
): TmdbDiscoverOptions => ({
  genreIds: filters.genreIds?.length ? filters.genreIds : undefined,
  studioId: filters.studioId ?? undefined,
  language: filters.language ?? undefined,
  releasedFrom: releasedFrom(filters),
  releasedTo: releasedTo(filters),
  minScore: filters.minScore ?? undefined,
  minVotes: filters.minVotes ?? undefined,
  maxVotes: filters.maxVotes ?? undefined,
  minRuntime: filters.minRuntime ?? undefined,
  maxRuntime: filters.maxRuntime ?? undefined,
  sort: filters.sort ?? undefined,
});
