import {
  CalendarCheck,
  CalendarClock,
  Cloud,
  Disc3,
  Ticket,
} from "lucide-react";
import { DateTime } from "luxon";

import type {
  IndexerData,
  ProductionCompany,
  TmdbReleaseDate,
  TmdbReleaseType,
} from "#app/_types/__generated__/graphql.ts";
import type { LucideIcon } from "lucide-react";

interface ReleaseKind {
  icon: LucideIcon;
  label: string;
  short: string;
}

/**
 * The kinds of release from TMDB More Details shows, as Seerr does: its icon,
 * its full name, and a short name for rows with little room. Limited and TV
 * releases are left out.
 */
const tmdbReleaseKinds = {
  theatrical: {
    icon: Ticket,
    label: "Theatrical Release",
    short: "Theatrical",
  },
  digital: { icon: Cloud, label: "Digital Release", short: "Digital" },
  physical: { icon: Disc3, label: "Physical Release", short: "Physical" },
} as const satisfies Partial<Record<TmdbReleaseType, ReleaseKind>>;

/**
 * Every kind of release More Details shows: those from TMDB, and for a movie
 * with none of them, the date it first came out, or comes out.
 */
export const releaseTypes = {
  ...tmdbReleaseKinds,
  released: { icon: CalendarCheck, label: "Released", short: "Released" },
  upcoming: {
    icon: CalendarClock,
    label: "Release Date",
    short: "Release date",
  },
} as const satisfies Record<string, ReleaseKind>;

/** A release of one of the kinds More Details shows. */
export type ShownReleaseDate = Pick<TmdbReleaseDate, "date"> & {
  type: keyof typeof releaseTypes;
};

/**
 * Whether More Details shows a release of this kind from TMDB.
 */
export const isShownRelease = <T extends Pick<TmdbReleaseDate, "type">>(
  release: T,
): release is T & { type: keyof typeof tmdbReleaseKinds } =>
  Object.hasOwn(tmdbReleaseKinds, release.type);

/**
 * The release dates More Details shows for a movie: its theatrical, digital
 * and physical releases. With none of those (only a limited release, say), it
 * shows the date the movie first came out instead, as Seerr does.
 *
 * @param releaseDates The movie's release dates of every kind
 * @param now When "first came out" is compared against, for whether it has yet
 */
export function shownReleaseDates(
  releaseDates: Pick<TmdbReleaseDate, "type" | "date">[],
  now = DateTime.now(),
): ShownReleaseDate[] {
  const shown = releaseDates.filter(isShownRelease);

  if (shown.length > 0) {
    return shown.map(({ type, date }) => ({ type, date }));
  }

  const [first] = releaseDates.toSorted((a, b) => a.date.localeCompare(b.date));

  if (!first) {
    return [];
  }

  const hasCome = DateTime.fromISO(first.date, { zone: "utc" }) <= now;

  return [{ type: hasCome ? "released" : "upcoming", date: first.date }];
}

/**
 * Formats a date TMDB gives as a calendar day, the same day in any time zone,
 * with a short month (6 Nov 2021, or Nov 6, 2021, by the reader's locale).
 */
export const formatCalendarDate = (date: string) =>
  DateTime.fromISO(date, { zone: "utc" }).toLocaleString(DateTime.DATE_MED);

/** An episode's code, like `S02E04`, as episode pages write it. */
export const formatEpisodeCode = (
  seasonNumber: number,
  episodeNumber: number,
) =>
  `S${seasonNumber.toString().padStart(2, "0")}E${episodeNumber.toString().padStart(2, "0")}`;

/**
 * The names (lowercased) that more than one production company has, so
 * those companies can show their country too.
 */
export function findDuplicateCompanyNames(
  productionCompanies: ProductionCompany[] | null,
) {
  return new Set(
    productionCompanies
      ?.filter(
        (company, index, self) =>
          index !== self.findIndex(({ name }) => name === company.name),
      )
      .map(({ name }) => name.toLowerCase()),
  );
}

/**
 * An empty list for More Details' layouts to default to, so neither makes a
 * new one each render.
 */
export const noneListed: never[] = [];

/**
 * A budget or revenue to show, or `null` for none: TMDB gives 0 for an amount
 * it doesn't know.
 */
export const knownAmount = (amount: number | null | undefined) =>
  amount !== null && amount !== undefined && amount > 0 ? amount : null;

/** Budgets and revenues are shown in whole dollars */
export const wholeAmount = {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
} as const;

/**
 * A language's standard code, from TMDB's, which has one of its own for
 * Cantonese.
 */
export const languageTag = (language: string) =>
  language === "cn" ? "yue" : language;

const languageNames = new Intl.DisplayNames("en", {
  type: "language",
  fallback: "none",
});

/**
 * The name of the language an item was made in, like Thai for `th`, or `null`
 * for none: TMDB gives `xx` when nothing is said in it.
 */
export const languageName = (language: string | null | undefined) =>
  language ? (languageNames.of(languageTag(language)) ?? null) : null;

/**
 * The scores an item has, by where they're from, IMDb first, or `null` when
 * it has none.
 */
export function knownScores(ratings: IndexerData["ratings"]) {
  const scores = new Map(
    (
      [
        ["IMDb", ratings?.imdb],
        ["TMDb", ratings?.tmdb],
      ] as const
    ).flatMap(([source, rating]) =>
      rating ? [[source, rating] as const] : [],
    ),
  );

  return scores.size > 0 ? scores : null;
}

/** When a show aired: its first episode, its latest one, and the next. */
export interface ShowAirDates {
  firstAired: string | null;
  lastAired: string | null;
  nextEpisode: {
    seasonNumber: number;
    episodeNumber: number;
    airDate?: string | null | undefined;
  } | null;
}

/** One of a show's air dates, as More Details lists it. */
export interface AirDateRow {
  label: "Premieres" | "First aired" | "Next episode" | "Last aired";
  /** The episode it's for, like `S02E04` */
  episode?: string;
  date: string | null;
}

/**
 * The air dates More Details shows for a show: when it first aired (or
 * premieres), then its next episode while one is scheduled, or else when its
 * latest one aired.
 */
export function airDateRows(
  { firstAired, lastAired, nextEpisode }: ShowAirDates,
  now = DateTime.now(),
): AirDateRow[] {
  const rows: AirDateRow[] = [];

  if (firstAired) {
    const hasAired = DateTime.fromISO(firstAired, { zone: "utc" }) <= now;

    rows.push({
      label: hasAired ? "First aired" : "Premieres",
      date: firstAired,
    });
  }

  if (nextEpisode) {
    rows.push({
      label: "Next episode",
      episode: formatEpisodeCode(
        nextEpisode.seasonNumber,
        nextEpisode.episodeNumber,
      ),
      date: nextEpisode.airDate ?? null,
    });
  } else if (lastAired && lastAired !== firstAired) {
    rows.push({ label: "Last aired", date: lastAired });
  }

  return rows;
}
