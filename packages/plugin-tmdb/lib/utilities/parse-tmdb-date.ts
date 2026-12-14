import { DateTime } from "@repo/util-plugin-sdk/helpers/dates";

/**
 * Parses a TMDB date string (e.g. `2008-01-20`).
 *
 * TMDB returns an empty string for unaired shows, so empty dates resolve to `null`.
 */
export function parseTmdbDate(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  return DateTime.fromISO(value).toJSDate();
}

/**
 * Parses a TMDB date (e.g. `2008-01-20`) as midnight UTC on that day, for a
 * date the frontend shows as a calendar date. {@link parseTmdbDate} uses the
 * server's time zone instead, which east of UTC lands on the day before.
 */
export function parseTmdbCalendarDate(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  return DateTime.fromISO(value, { zone: "utc" }).toJSDate();
}
