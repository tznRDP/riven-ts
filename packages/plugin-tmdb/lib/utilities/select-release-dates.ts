import { DateTime } from "@repo/util-plugin-sdk/helpers/dates";

import type { MovieReleaseDates200Schema } from "../__generated__/zod/movieReleaseDatesSchema.ts";
import type { TmdbReleaseType } from "../schema/enums/release-type.enum.ts";
import type { TmdbReleaseDate } from "../schema/types/tmdb-release-date.type.ts";

type CountryReleaseDates = NonNullable<
  MovieReleaseDates200Schema["results"]
>[number];

/**
 * TMDB's release types, by number. Premieres (1) are left out.
 */
const releaseTypes = new Map<number, TmdbReleaseType>([
  [2, "limited_theatrical"],
  [3, "theatrical"],
  [4, "digital"],
  [5, "physical"],
  [6, "tv"],
]);

const fallbackCountry = "US";

/**
 * Parses a TMDB release date, e.g. `2026-10-23T00:00:00.000Z`.
 *
 * @returns The date, or null when it's missing or can't be read
 */
function parseReleaseDate(value: string | undefined) {
  if (!value) {
    return null;
  }

  try {
    return DateTime.fromISO(value, { zone: "utc" });
  } catch {
    // Luxon is set to throw on invalid dates
    return null;
  }
}

/**
 * The earliest date of each release type across `countries`, oldest first.
 */
function earliestOfEachType(countries: CountryReleaseDates[]) {
  const earliest = new Map<TmdbReleaseType, DateTime>();

  for (const { release_date: releaseDate, type } of countries.flatMap(
    ({ release_dates: releaseDates }) => releaseDates ?? [],
  )) {
    const releaseType = type === undefined ? undefined : releaseTypes.get(type);
    const date = parseReleaseDate(releaseDate);

    if (!releaseType || !date?.isValid) {
      continue;
    }

    const current = earliest.get(releaseType);

    if (!current || date.toMillis() < current.toMillis()) {
      earliest.set(releaseType, date);
    }
  }

  return [...earliest]
    .toSorted(([, a], [, b]) => a.toMillis() - b.toMillis())
    .map<TmdbReleaseDate>(([type, date]) => ({ type, date: date.toJSDate() }));
}

/**
 * Picks a movie's release dates for the country in `locale` (e.g. `en-GB`
 * picks GB): the earliest date of each release type, oldest first.
 *
 * Falls back to the US when that country has none, and then to the earliest
 * date of each type in any country.
 */
export function selectReleaseDates(
  results: CountryReleaseDates[],
  locale: string,
) {
  const [, region] = locale.toUpperCase().split("-");

  for (const country of new Set([region, fallbackCountry])) {
    if (!country) {
      continue;
    }

    const releaseDates = earliestOfEachType(
      results.filter(
        ({ iso_3166_1: countryCode }) => countryCode?.toUpperCase() === country,
      ),
    );

    if (releaseDates.length > 0) {
      return releaseDates;
    }
  }

  return earliestOfEachType(results);
}
